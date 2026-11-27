import type { Context } from 'hono'
import type { AppEnv, SessionUser } from '../types'

export type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500 | 502 | 503 | 504

export function jsonError(
  c: Context<AppEnv>,
  status: ErrorStatus,
  code: string,
  message: string,
  extra?: Record<string, unknown>,
) {
  return c.json({ error: { code, message, ...(extra ?? {}) } }, status)
}

export async function readBody(c: Context<AppEnv>): Promise<Record<string, unknown>> {
  try {
    const body = (await c.req.json()) as unknown
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>
    return {}
  } catch {
    return {}
  }
}

/** Route handlers run behind requireAuth, so the user is always present here. */
export function currentUser(c: Context<AppEnv>): SessionUser {
  const user = c.get('user')
  if (!user) throw new Error('unauthenticated')
  return user
}

export function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

export function int(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}
