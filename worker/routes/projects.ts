import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { BASE_SYSTEM_PROMPT, asList, asObjects, asText, callAiJson } from '../lib/ai'
import { getProfile, profilePromptContext, recordUsage } from '../lib/db'
import { aiFailureResponse, guardAi } from '../lib/guard'
import { currentUser, jsonError, readBody, text } from '../lib/http'
import { requireAuth } from './auth'

const projects = new Hono<AppEnv>()
projects.use('*', requireAuth)

export type RecommendedProject = {
  title: string
  problem: string
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  tech: string[]
  features: string[]
  outcomes: string[]
  time: string
  portfolioTips: string[]
}

function normalizeProjects(data: Record<string, unknown>): RecommendedProject[] {
  return asObjects(
    data.projects,
    (item) => {
      const title = asText(item.title, 120)
      if (!title) return null
      const raw = asText(item.difficulty, 20).toLowerCase()
      const difficulty: RecommendedProject['difficulty'] = raw.startsWith('adv')
        ? 'Advanced'
        : raw.startsWith('beg')
          ? 'Beginner'
          : 'Intermediate'
      return {
        title,
        problem: asText(item.problem, 500),
        difficulty,
        tech: asList(item.tech, 8, 40),
        features: asList(item.features, 6, 160),
        outcomes: asList(item.outcomes, 5, 160),
        time: asText(item.time, 60),
        portfolioTips: asList(item.portfolioTips, 4, 220),
      }
    },
    8,
  )
}

projects.post('/ai/projects', async (c) => {
  const guard = await guardAi(c, 'projects')
  if (guard) return guard

  const user = currentUser(c)
  const body = await readBody(c)
  const profile = await getProfile(c.env.DB, user.id)
  const targetRole = text(body.targetRole, 80) || profile?.targetRole || ''
  const focus = text(body.focus, 200)

  if (!targetRole) {
    return jsonError(c, 400, 'missing_role', 'Set a target career before requesting project ideas.')
  }

  const prompt = `CANDIDATE PROFILE:
${profilePromptContext(profile)}

TARGET ROLE: ${targetRole}
${focus ? `CANDIDATE FOCUS: ${focus}` : ''}

Recommend portfolio projects that would make this candidate credible for the target role, given the skills they already have.
Return JSON with exactly this shape:
{
  "projects": [
    {
      "title": string,
      "problem": string (the real-world problem it solves, 1-2 sentences),
      "difficulty": "Beginner" | "Intermediate" | "Advanced",
      "tech": [3-6 technologies],
      "features": [3-6 features to build],
      "outcomes": [2-4 learning outcomes],
      "time": string (e.g. "2-3 weeks at 8 hrs/week"),
      "portfolioTips": [2-4 tips on presenting it]
    }
  ]
}
Return exactly 6 projects: 2 Beginner, 2 Intermediate, 2 Advanced. Make them specific and buildable, not generic clones.`

  const result = await callAiJson(c.env, { system: BASE_SYSTEM_PROMPT, user: prompt, maxTokens: 2800 })
  if (!result.ok) return aiFailureResponse(c, result.error)

  const list = normalizeProjects(result.data)
  if (list.length === 0) {
    return jsonError(c, 502, 'invalid_projects', 'The project suggestions came back empty. Please retry.')
  }
  await recordUsage(c.env.DB, user.id, 'ai:projects')

  return c.json({ targetRole, projects: list })
})

projects.post('/projects/save', async (c) => {
  const user = currentUser(c)
  const body = await readBody(c)
  const project = body.project
  if (!project || typeof project !== 'object') {
    return jsonError(c, 400, 'invalid_project', 'No project was provided.')
  }
  const title = asText((project as Record<string, unknown>).title, 120)
  if (!title) return jsonError(c, 400, 'invalid_project', 'A project needs a title.')

  // Compare parsed titles rather than a LIKE pattern: titles containing % or _
  // would otherwise match unrelated projects and be silently dropped.
  const rows = await c.env.DB.prepare('SELECT id, payload FROM saved_projects WHERE user_id = ? LIMIT 200')
    .bind(user.id)
    .all<{ id: string; payload: string }>()
  const normalized = title.trim().toLowerCase()
  const existing = (rows.results ?? []).find((row) => {
    try {
      const payload = JSON.parse(row.payload) as { title?: unknown }
      return typeof payload.title === 'string' && payload.title.trim().toLowerCase() === normalized
    } catch {
      return false
    }
  })
  if (existing) return c.json({ ok: true, duplicate: true })

  const id = crypto.randomUUID()
  await c.env.DB.prepare('INSERT INTO saved_projects (id, user_id, payload, created_at) VALUES (?, ?, ?, ?)')
    .bind(id, user.id, JSON.stringify({ ...(project as Record<string, unknown>), title }), Date.now())
    .run()
  return c.json({ ok: true, id })
})

projects.get('/projects/saved', async (c) => {
  const user = currentUser(c)
  const rows = await c.env.DB.prepare(
    'SELECT id, payload, created_at FROM saved_projects WHERE user_id = ? ORDER BY created_at DESC LIMIT 24',
  )
    .bind(user.id)
    .all<{ id: string; payload: string; created_at: number }>()

  return c.json({
    saved: (rows.results ?? []).map((row) => {
      let payload: Record<string, unknown> = {}
      try {
        payload = JSON.parse(row.payload) as Record<string, unknown>
      } catch {
        payload = {}
      }
      return { id: row.id, createdAt: row.created_at, project: payload }
    }),
  })
})

projects.delete('/projects/saved/:id', async (c) => {
  const user = currentUser(c)
  await c.env.DB.prepare('DELETE FROM saved_projects WHERE id = ? AND user_id = ?')
    .bind(c.req.param('id'), user.id)
    .run()
  return c.json({ ok: true })
})

export default projects
