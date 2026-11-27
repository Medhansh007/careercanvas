import { Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import type { AppEnv, SessionUser } from '../types'
import {
  clearSessionCookie,
  clientIp,
  createSession,
  currentToken,
  destroySession,
  generateRecoveryCode,
  hashPassword,
  hashRecoveryCode,
  normalizeEmail,
  sameOrigin,
  setSessionCookie,
  validateEmail,
  validatePassword,
  verifyPassword,
} from '../lib/auth'
import { getProfile, rateLimit } from '../lib/db'
import { currentUser, jsonError, readBody, text } from '../lib/http'

const auth = new Hono<AppEnv>()

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.get('user')) {
    return jsonError(c, 401, 'unauthenticated', 'Please sign in to continue.')
  }
  await next()
})

function publicUser(user: SessionUser) {
  return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt }
}

auth.post('/signup', async (c) => {
  if (!sameOrigin(c)) return jsonError(c, 403, 'bad_origin', 'Request blocked: unexpected origin.')

  const db = c.env.DB
  const limited = await rateLimit(db, `signup:${clientIp(c)}`, 10, 60 * 60 * 1000)
  if (!limited.allowed) {
    return jsonError(c, 429, 'rate_limited', 'Too many sign-up attempts from this network. Try again later.', {
      retryAfter: limited.retryAfter,
    })
  }

  const body = await readBody(c)
  const name = text(body.name, 80)
  const email = normalizeEmail(text(body.email, 254))
  const password = typeof body.password === 'string' ? body.password : ''

  if (name.length < 2) return jsonError(c, 400, 'invalid_name', 'Please enter your full name.')
  if (!validateEmail(email)) return jsonError(c, 400, 'invalid_email', 'Enter a valid email address.')
  const passwordError = validatePassword(password)
  if (passwordError) return jsonError(c, 400, 'invalid_password', passwordError)

  const existing = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first()
  if (existing) {
    return jsonError(c, 409, 'email_taken', 'An account already exists for this email. Try signing in instead.')
  }

  const userId = crypto.randomUUID()
  const recoveryCode = generateRecoveryCode()
  const [passwordHash, recoveryHash] = await Promise.all([hashPassword(password), hashRecoveryCode(recoveryCode)])
  const now = Date.now()

  try {
    await db
      .prepare('INSERT INTO users (id, email, name, password_hash, recovery_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(userId, email, name, passwordHash, recoveryHash, now)
      .run()
  } catch {
    return jsonError(c, 409, 'email_taken', 'An account already exists for this email. Try signing in instead.')
  }

  await db.prepare('INSERT INTO profiles (user_id, updated_at) VALUES (?, ?)').bind(userId, now).run()

  const token = await createSession(db, userId)
  setSessionCookie(c, token)

  return c.json({
    user: publicUser({ id: userId, email, name, createdAt: now }),
    profile: null,
    recoveryCode,
  })
})

auth.post('/login', async (c) => {
  if (!sameOrigin(c)) return jsonError(c, 403, 'bad_origin', 'Request blocked: unexpected origin.')

  const db = c.env.DB
  const body = await readBody(c)
  const email = normalizeEmail(text(body.email, 254))
  const password = typeof body.password === 'string' ? body.password : ''

  if (!validateEmail(email) || !password) {
    return jsonError(c, 400, 'invalid_credentials', 'Enter your email and password.')
  }

  const limited = await rateLimit(db, `login:${clientIp(c)}:${email}`, 10, 10 * 60 * 1000)
  if (!limited.allowed) {
    return jsonError(c, 429, 'rate_limited', 'Too many sign-in attempts. Please wait a few minutes.', {
      retryAfter: limited.retryAfter,
    })
  }

  const user = await db
    .prepare('SELECT id, email, name, password_hash, created_at FROM users WHERE email = ?')
    .bind(email)
    .first<{ id: string; email: string; name: string; password_hash: string; created_at: number }>()

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return jsonError(c, 401, 'invalid_credentials', 'That email and password combination does not match our records.')
  }

  const token = await createSession(db, user.id)
  setSessionCookie(c, token)
  const profile = await getProfile(db, user.id)

  return c.json({
    user: publicUser({ id: user.id, email: user.email, name: user.name, createdAt: user.created_at }),
    profile,
  })
})

auth.post('/logout', async (c) => {
  const token = currentToken(c)
  if (token) await destroySession(c.env.DB, token)
  clearSessionCookie(c)
  return c.json({ ok: true })
})

auth.get('/me', async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ user: null, profile: null })
  const profile = await getProfile(c.env.DB, user.id)
  return c.json({ user: publicUser(user), profile })
})

auth.post('/reset', async (c) => {
  if (!sameOrigin(c)) return jsonError(c, 403, 'bad_origin', 'Request blocked: unexpected origin.')

  const db = c.env.DB
  const body = await readBody(c)
  const email = normalizeEmail(text(body.email, 254))
  const recoveryCode = text(body.recoveryCode, 40)
  const password = typeof body.password === 'string' ? body.password : ''

  if (!validateEmail(email) || !recoveryCode) {
    return jsonError(c, 400, 'invalid_request', 'Enter your email and recovery code.')
  }
  const passwordError = validatePassword(password)
  if (passwordError) return jsonError(c, 400, 'invalid_password', passwordError)

  const limited = await rateLimit(db, `reset:${clientIp(c)}:${email}`, 8, 30 * 60 * 1000)
  if (!limited.allowed) {
    return jsonError(c, 429, 'rate_limited', 'Too many reset attempts. Please wait before trying again.', {
      retryAfter: limited.retryAfter,
    })
  }

  const user = await db
    .prepare('SELECT id, recovery_hash FROM users WHERE email = ?')
    .bind(email)
    .first<{ id: string; recovery_hash: string | null }>()

  if (!user || !user.recovery_hash || user.recovery_hash !== (await hashRecoveryCode(recoveryCode))) {
    return jsonError(c, 401, 'invalid_recovery', 'That email and recovery code combination is not valid.')
  }

  const passwordHash = await hashPassword(password)
  await db
    .prepare('UPDATE users SET password_hash = ? WHERE id = ?')
    .bind(passwordHash, user.id)
    .run()
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run()

  const token = await createSession(db, user.id)
  setSessionCookie(c, token)
  return c.json({ ok: true })
})

auth.post('/password', requireAuth, async (c) => {
  const db = c.env.DB
  const user = currentUser(c)
  const body = await readBody(c)
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : ''
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''

  const passwordError = validatePassword(newPassword)
  if (passwordError) return jsonError(c, 400, 'invalid_password', passwordError)

  const row = await db.prepare('SELECT password_hash FROM users WHERE id = ?').bind(user.id).first<{ password_hash: string }>()
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    return jsonError(c, 401, 'invalid_credentials', 'Your current password is incorrect.')
  }

  const passwordHash = await hashPassword(newPassword)
  await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(passwordHash, user.id).run()

  const token = currentToken(c)
  if (token) await destroySession(db, token)
  const fresh = await createSession(db, user.id)
  setSessionCookie(c, fresh)
  return c.json({ ok: true })
})

export default auth
