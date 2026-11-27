import { Hono } from 'hono'
import type { AppEnv } from './types'
import { ensureSchema } from './lib/db'
import { sameOrigin, userForRequest } from './lib/auth'
import { jsonError } from './lib/http'
import { DEFAULT_MODEL } from './lib/ai'
import authRoutes from './routes/auth'
import profileRoutes from './routes/profile'
import resumeRoutes from './routes/resume'
import matchRoutes from './routes/match'
import roadmapRoutes from './routes/roadmap'
import projectRoutes from './routes/projects'
import interviewRoutes from './routes/interview'
import jobRoutes from './routes/jobs'
import dashboardRoutes from './routes/dashboard'

const app = new Hono<AppEnv>()

// Bootstrap the schema, block cross-site mutations and resolve the session.
app.use('/api/*', async (c, next) => {
  await ensureSchema(c.env.DB)
  if (!sameOrigin(c)) {
    return jsonError(c, 403, 'bad_origin', 'Request blocked: unexpected origin.')
  }
  c.set('user', await userForRequest(c))
  await next()
})

app.get('/api/health', (c) =>
  c.json({
    ok: true,
    aiConfigured: Boolean(c.env.OPENROUTER_API_KEY),
    model: c.env.OPENROUTER_MODEL || DEFAULT_MODEL,
  }),
)

app.route('/api/auth', authRoutes)
app.route('/api', profileRoutes)
app.route('/api', resumeRoutes)
app.route('/api', matchRoutes)
app.route('/api', roadmapRoutes)
app.route('/api', projectRoutes)
app.route('/api', interviewRoutes)
app.route('/api', jobRoutes)
app.route('/api', dashboardRoutes)

app.all('/api/*', (c) => jsonError(c, 404, 'not_found', 'That API endpoint does not exist.'))

// Static assets with SPA fallback (also handled by the hosting layer).
app.get('*', async (c) => {
  const response = await c.env.ASSETS.fetch(c.req.raw)
  if (response.status === 404) {
    const url = new URL(c.req.url)
    url.pathname = '/index.html'
    return c.env.ASSETS.fetch(url.toString())
  }
  return response
})

app.onError((err, c) => {
  console.error('Unhandled worker error:', err)
  return jsonError(c, 500, 'server_error', 'Something went wrong on our side. Please try again.')
})

export default app
