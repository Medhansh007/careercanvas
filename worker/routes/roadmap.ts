import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { BASE_SYSTEM_PROMPT, asList, asText, callAiJson } from '../lib/ai'
import { getProfile, profilePromptContext, recordUsage } from '../lib/db'
import { aiFailureResponse, guardAi } from '../lib/guard'
import { currentUser, int, jsonError, readBody, text } from '../lib/http'
import { resourcesForRole } from '../lib/resources'
import { requireAuth } from './auth'

const roadmap = new Hono<AppEnv>()
roadmap.use('*', requireAuth)

export type RoadmapStage = {
  name: string
  duration: string
  objectives: string[]
  skills: string[]
  projects: string[]
  tasks: string[]
  resources: { title: string; url: string; type: string }[]
}

export type RoadmapPayload = { title: string; summary: string; stages: RoadmapStage[] }

function normalizeStage(raw: Record<string, unknown>, role: string, index: number): RoadmapStage {
  return {
    name: asText(raw.name, 90) || `Stage ${index + 1}`,
    duration: asText(raw.duration, 60),
    objectives: asList(raw.objectives, 6, 220),
    skills: asList(raw.skills, 8, 60),
    projects: asList(raw.projects, 4, 220),
    tasks: asList(raw.tasks, 9, 180),
    resources: resourcesForRole(role, index),
  }
}

function normalizePayload(raw: Record<string, unknown>, role: string): RoadmapPayload {
  const stages = Array.isArray(raw.stages) ? raw.stages.slice(0, 6) : []
  const normalized = stages
    .filter((stage): stage is Record<string, unknown> => Boolean(stage) && typeof stage === 'object')
    .map((stage, index) => normalizeStage(stage, role, index))
  if (normalized.length === 0) {
    return {
      title: `${role} roadmap`,
      summary: 'Your roadmap could not be structured. Try generating again.',
      stages: [],
    }
  }
  return {
    title: asText(raw.title, 120) || `${role} roadmap`,
    summary: asText(raw.summary, 900),
    stages: normalized,
  }
}

function safeParse<T>(value: string | null): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

type RoadmapRow = { id: string; target_role: string; payload: string; created_at: number; updated_at: number }

async function latestRoadmap(db: D1Database, userId: string): Promise<RoadmapRow | null> {
  return db
    .prepare('SELECT id, target_role, payload, created_at, updated_at FROM roadmaps WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
    .bind(userId)
    .first<RoadmapRow>()
}

async function buildResponse(db: D1Database, row: RoadmapRow) {
  const payload = safeParse<RoadmapPayload>(row.payload) ?? { title: '', summary: '', stages: [] }
  const taskRows = await db
    .prepare('SELECT stage_index, task_index, done FROM roadmap_tasks WHERE roadmap_id = ?')
    .bind(row.id)
    .all<{ stage_index: number; task_index: number; done: number }>()

  const doneSet = new Set(
    (taskRows.results ?? []).filter((task) => task.done === 1).map((task) => `${task.stage_index}:${task.task_index}`),
  )

  let totalDone = 0
  let total = 0
  const stages = payload.stages.map((stage, stageIndex) => {
    const tasks = stage.tasks.map((title, taskIndex) => {
      const done = doneSet.has(`${stageIndex}:${taskIndex}`)
      if (done) totalDone += 1
      total += 1
      return { title, done }
    })
    const stageDone = tasks.filter((task) => task.done).length
    return {
      ...stage,
      tasks,
      progress: {
        done: stageDone,
        total: tasks.length,
        percent: tasks.length ? Math.round((stageDone / tasks.length) * 100) : 0,
      },
    }
  })

  return {
    id: row.id,
    targetRole: row.target_role,
    title: payload.title,
    summary: payload.summary,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    stages,
    progress: { done: totalDone, total, percent: total ? Math.round((totalDone / total) * 100) : 0 },
  }
}

roadmap.post('/ai/roadmap', async (c) => {
  const guard = await guardAi(c, 'roadmap')
  if (guard) return guard

  const user = currentUser(c)
  const body = await readBody(c)
  const profile = await getProfile(c.env.DB, user.id)
  const targetRole = text(body.targetRole, 80) || profile?.targetRole || ''
  const timeline = text(body.timeline, 60) || profile?.timeline || '6 months'

  if (!targetRole) {
    return jsonError(c, 400, 'missing_role', 'Set a target career in your profile before generating a roadmap.')
  }

  const prompt = `CANDIDATE PROFILE:
${profilePromptContext(profile)}

TARGET ROLE: ${targetRole}
DESIRED TIMELINE: ${timeline}
WEEKLY STUDY TIME: ${profile?.hoursPerWeek ? `${profile.hoursPerWeek} hours` : 'unknown'}

Design a personalised, realistic career roadmap. Calibrate depth to the candidate's experience level and keep the workload achievable in the stated weekly hours.
Return JSON with exactly these keys:
{
  "title": string (e.g. "Your path to Data Analyst"),
  "summary": string (2-3 sentences, honest about the timeline),
  "stages": [
    {
      "name": string,
      "duration": string (e.g. "4 weeks at 8 hrs/week"),
      "objectives": [3-5 measurable learning objectives],
      "skills": [3-6 specific skills],
      "projects": [1-3 concrete portfolio projects],
      "tasks": [4-8 short imperative checklist items, each completable in a few hours]
    }
  ]
}
Use exactly 5 stages in this order: Fundamentals, Core technical skills, Practical projects, Portfolio and visibility, Interview preparation. Tasks must be concrete actions, not vague topics.`

  const result = await callAiJson(c.env, { system: BASE_SYSTEM_PROMPT, user: prompt, maxTokens: 3200 })
  if (!result.ok) return aiFailureResponse(c, result.error)

  const payload = normalizePayload(result.data, targetRole)
  if (payload.stages.length === 0) {
    return jsonError(c, 502, 'invalid_roadmap', 'The roadmap came back empty. Please try generating again.')
  }

  const now = Date.now()
  const id = crypto.randomUUID()

  await c.env.DB.prepare('DELETE FROM roadmap_tasks WHERE user_id = ?').bind(user.id).run()
  await c.env.DB.prepare('DELETE FROM roadmaps WHERE user_id = ?').bind(user.id).run()
  await c.env.DB.prepare(
    'INSERT INTO roadmaps (id, user_id, target_role, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(id, user.id, targetRole, JSON.stringify(payload), now, now)
    .run()
  await recordUsage(c.env.DB, user.id, 'ai:roadmap')

  const row: RoadmapRow = { id, target_role: targetRole, payload: JSON.stringify(payload), created_at: now, updated_at: now }
  return c.json({ roadmap: await buildResponse(c.env.DB, row) })
})

roadmap.get('/roadmap', async (c) => {
  const user = currentUser(c)
  const row = await latestRoadmap(c.env.DB, user.id)
  if (!row) return c.json({ roadmap: null })
  return c.json({ roadmap: await buildResponse(c.env.DB, row) })
})

roadmap.post('/roadmap/toggle', async (c) => {
  const user = currentUser(c)
  const body = await readBody(c)
  const stageIndex = int(body.stageIndex, 0, 20, -1)
  const taskIndex = int(body.taskIndex, 0, 40, -1)
  const done = body.done === true

  const row = await latestRoadmap(c.env.DB, user.id)
  if (!row) return jsonError(c, 404, 'no_roadmap', 'Generate a roadmap before tracking tasks.')

  const payload = safeParse<RoadmapPayload>(row.payload)
  const stage = payload?.stages[stageIndex]
  if (!stage || !stage.tasks[taskIndex]) {
    return jsonError(c, 400, 'invalid_task', 'That roadmap task does not exist.')
  }

  const taskId = `${row.id}:${stageIndex}:${taskIndex}`
  await c.env.DB.prepare(
    `INSERT INTO roadmap_tasks (id, roadmap_id, user_id, stage_index, task_index, title, done, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET done = excluded.done, completed_at = excluded.completed_at`,
  )
    .bind(taskId, row.id, user.id, stageIndex, taskIndex, stage.tasks[taskIndex], done ? 1 : 0, done ? Date.now() : null)
    .run()

  return c.json({ roadmap: await buildResponse(c.env.DB, row) })
})

roadmap.post('/ai/roadmap/stage', async (c) => {
  const guard = await guardAi(c, 'roadmap-stage')
  if (guard) return guard

  const user = currentUser(c)
  const body = await readBody(c)
  const stageIndex = int(body.stageIndex, 0, 10, -1)
  const row = await latestRoadmap(c.env.DB, user.id)
  if (!row) return jsonError(c, 404, 'no_roadmap', 'Generate a roadmap first.')
  const payload = safeParse<RoadmapPayload>(row.payload)
  const stage = payload?.stages[stageIndex]
  if (!payload || !stage) return jsonError(c, 400, 'invalid_stage', 'That roadmap stage does not exist.')

  const profile = await getProfile(c.env.DB, user.id)
  const instruction = text(body.instruction, 300)

  const prompt = `CANDIDATE PROFILE:
${profilePromptContext(profile)}

TARGET ROLE: ${row.target_role}
The candidate wants a fresh version of stage ${stageIndex + 1} of their roadmap.
Current stage name: ${stage.name}
Current objectives: ${stage.objectives.join('; ') || 'none'}
${instruction ? `Candidate's request for this stage: ${instruction}` : 'Keep the same theme but make it more specific and practical.'}

Return JSON for exactly one stage:
{
  "name": string,
  "duration": string,
  "objectives": [3-5 measurable objectives],
  "skills": [3-6 skills],
  "projects": [1-3 concrete projects],
  "tasks": [4-8 short imperative checklist items]
}`

  const result = await callAiJson(c.env, { system: BASE_SYSTEM_PROMPT, user: prompt, maxTokens: 1600 })
  if (!result.ok) return aiFailureResponse(c, result.error)

  const regenerated = normalizeStage(result.data, row.target_role, stageIndex)
  const stages = [...payload.stages]
  stages[stageIndex] = regenerated
  const nextPayload: RoadmapPayload = { ...payload, stages }

  await c.env.DB.prepare('UPDATE roadmaps SET payload = ?, updated_at = ? WHERE id = ?')
    .bind(JSON.stringify(nextPayload), Date.now(), row.id)
    .run()
  await c.env.DB.prepare('DELETE FROM roadmap_tasks WHERE roadmap_id = ? AND stage_index = ?')
    .bind(row.id, stageIndex)
    .run()
  await recordUsage(c.env.DB, user.id, 'ai:roadmap-stage')

  return c.json({ roadmap: await buildResponse(c.env.DB, { ...row, payload: JSON.stringify(nextPayload) }) })
})

export default roadmap
