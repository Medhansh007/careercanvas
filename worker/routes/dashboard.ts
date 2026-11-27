import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { getProfile } from '../lib/db'
import { currentUser } from '../lib/http'
import { requireAuth } from './auth'
import type { ResumeAnalysis } from './resume'
import type { JobMatch } from './match'
import type { RoadmapPayload } from './roadmap'

const dashboard = new Hono<AppEnv>()
dashboard.use('*', requireAuth)

function parse<T>(value: string | null): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

dashboard.get('/dashboard', async (c) => {
  const user = currentUser(c)
  const db = c.env.DB

  const [profile, resumeRows, resumeCount, matchRows, roadmapRow, interviewSessions, answerStats, savedRows, activeDays] =
    await Promise.all([
      getProfile(db, user.id),
      db
        .prepare('SELECT id, target_role, score, created_at FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 6')
        .bind(user.id)
        .all<{ id: string; target_role: string; score: number; created_at: number }>(),
      db.prepare('SELECT COUNT(*) AS n FROM resume_analyses WHERE user_id = ?').bind(user.id).first<{ n: number }>(),
      db
        .prepare('SELECT id, job_title, company, match_score, created_at FROM job_matches WHERE user_id = ? ORDER BY created_at DESC LIMIT 4')
        .bind(user.id)
        .all<{ id: string; job_title: string; company: string; match_score: number; created_at: number }>(),
      db
        .prepare('SELECT id, target_role, payload, created_at, updated_at FROM roadmaps WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
        .bind(user.id)
        .first<{ id: string; target_role: string; payload: string; created_at: number; updated_at: number }>(),
      db
        .prepare('SELECT id, role, category, difficulty, created_at FROM interview_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 5')
        .bind(user.id)
        .all<{ id: string; role: string; category: string; difficulty: string; created_at: number }>(),
      db
        .prepare('SELECT COUNT(*) AS n, AVG(score) AS avg FROM interview_answers WHERE user_id = ?')
        .bind(user.id)
        .first<{ n: number; avg: number | null }>(),
      db
        .prepare('SELECT id, payload, created_at FROM saved_projects WHERE user_id = ? ORDER BY created_at DESC LIMIT 4')
        .bind(user.id)
        .all<{ id: string; payload: string; created_at: number }>(),
      db
        .prepare(`SELECT COUNT(DISTINCT date(created_at / 1000, 'unixepoch')) AS n FROM usage_events WHERE user_id = ? AND created_at > ?`)
        .bind(user.id, Date.now() - 14 * 24 * 60 * 60 * 1000)
        .first<{ n: number }>(),
    ])

  const resumes = (resumeRows.results ?? []).map((row) => ({
    id: row.id,
    targetRole: row.target_role,
    score: row.score,
    createdAt: row.created_at,
  }))
  const matches = (matchRows.results ?? []).map((row) => ({
    id: row.id,
    jobTitle: row.job_title,
    company: row.company,
    matchScore: row.match_score,
    createdAt: row.created_at,
  }))

  // Roadmap progress + per-skill levels derived from completed tasks.
  let roadmap = null as null | {
    id: string
    targetRole: string
    title: string
    summary: string
    createdAt: number
    progress: { done: number; total: number; percent: number }
    stages: { name: string; duration: string; percent: number; skills: string[]; nextTask: string | null }[]
    nextTask: { stageIndex: number; stage: string; title: string } | null
  }
  const skillLevels = new Map<string, number>()

  if (roadmapRow) {
    const payload = parse<RoadmapPayload>(roadmapRow.payload) ?? { title: '', summary: '', stages: [] }
    const taskRows = await db
      .prepare('SELECT stage_index, task_index, done FROM roadmap_tasks WHERE roadmap_id = ?')
      .bind(roadmapRow.id)
      .all<{ stage_index: number; task_index: number; done: number }>()
    const doneSet = new Set(
      (taskRows.results ?? []).filter((task) => task.done === 1).map((task) => `${task.stage_index}:${task.task_index}`),
    )

    let totalDone = 0
    let total = 0
    let nextTask: { stageIndex: number; stage: string; title: string } | null = null

    const stages = payload.stages.map((stage, stageIndex) => {
      const done = stage.tasks.filter((_, taskIndex) => doneSet.has(`${stageIndex}:${taskIndex}`)).length
      const stageTotal = stage.tasks.length
      totalDone += done
      total += stageTotal
      const percent = stageTotal ? Math.round((done / stageTotal) * 100) : 0
      for (const skill of stage.skills) {
        skillLevels.set(skill, Math.max(skillLevels.get(skill) ?? 0, percent))
      }
      const nextIndex = stage.tasks.findIndex((_, taskIndex) => !doneSet.has(`${stageIndex}:${taskIndex}`))
      if (!nextTask && nextIndex >= 0) nextTask = { stageIndex, stage: stage.name, title: stage.tasks[nextIndex] }
      return { name: stage.name, duration: stage.duration, percent, skills: stage.skills, nextTask: stage.tasks[nextIndex] ?? null }
    })

    roadmap = {
      id: roadmapRow.id,
      targetRole: roadmapRow.target_role,
      title: payload.title,
      summary: payload.summary,
      createdAt: roadmapRow.created_at,
      progress: { done: totalDone, total, percent: total ? Math.round((totalDone / total) * 100) : 0 },
      stages,
      nextTask,
    }
  }

  const latestResume = resumes[0] ?? null
  const resumeScore = latestResume?.score ?? 0
  const roadmapPercent = roadmap?.progress.percent ?? 0
  const interviewAvg = answerStats?.avg ? Math.round(answerStats.avg) : 0
  const consistency = Math.min(100, Math.round(((activeDays?.n ?? 0) / 14) * 100))

  const readiness = {
    score: Math.round(resumeScore * 0.35 + roadmapPercent * 0.35 + interviewAvg * 0.2 + consistency * 0.1),
    breakdown: [
      { label: 'Resume quality', value: resumeScore, weight: 35 },
      { label: 'Roadmap progress', value: roadmapPercent, weight: 35 },
      { label: 'Interview practice', value: interviewAvg, weight: 20 },
      { label: 'Consistency', value: consistency, weight: 10 },
    ],
  }

  const skills = Array.from(skillLevels.entries())
    .map(([skill, level]) => ({ skill, level }))
    .sort((a, b) => b.level - a.level)
    .slice(0, 10)

  const insights: string[] = []
  if (!latestResume) {
    insights.push('Analyze your resume to establish a readiness baseline for your target role.')
  } else if (latestResume.score < 75) {
    insights.push(`Your latest resume scored ${latestResume.score}/100. The fastest gain is usually tightening bullet points with measurable outcomes.`)
  } else {
    insights.push(`Your resume is scoring ${latestResume.score}/100 for ${latestResume.targetRole}. Keep it tailored to each role you apply for.`)
  }
  if (roadmap?.nextTask) {
    insights.push(`Next roadmap step: ${roadmap.nextTask.title} (${roadmap.nextTask.stage}).`)
  } else if (!roadmap) {
    insights.push('Generate a career roadmap to turn your target role into a week-by-week plan.')
  }
  if ((answerStats?.n ?? 0) === 0) {
    insights.push('Run one mock interview to surface the answers you need to rehearse before applying.')
  } else if (interviewAvg < 70) {
    insights.push(`Your mock interview average is ${interviewAvg}/100. Focus on structure — situation, action, measurable result.`)
  }
  if (matches.length > 0) {
    const best = [...matches].sort((a, b) => b.matchScore - a.matchScore)[0]
    insights.push(`Best job match so far: ${best.jobTitle || 'Untitled role'} at ${best.matchScore}%. Target the gaps listed there before applying.`)
  }

  const latestMatchRow = await db
    .prepare('SELECT payload FROM job_matches WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
    .bind(user.id)
    .first<{ payload: string }>()
  const latestMatch = parse<JobMatch>(latestMatchRow?.payload ?? null)
  const latestResumePayloadRow = await db
    .prepare('SELECT payload FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
    .bind(user.id)
    .first<{ payload: string }>()
  const latestAnalysis = parse<ResumeAnalysis>(latestResumePayloadRow?.payload ?? null)

  return c.json({
    user: { name: user.name, email: user.email },
    profile,
    readiness,
    counts: {
      resumes: resumeCount?.n ?? 0,
      interviews: answerStats?.n ?? 0,
      savedProjects: savedRows.results?.length ?? 0,
    },
    resumes,
    matches,
    roadmap,
    skills,
    interview: {
      answered: answerStats?.n ?? 0,
      average: interviewAvg,
      sessions: (interviewSessions.results ?? []).map((row) => ({
        id: row.id,
        role: row.role,
        category: row.category,
        difficulty: row.difficulty,
        createdAt: row.created_at,
      })),
    },
    savedProjects: (savedRows.results ?? []).map((row) => {
      const payload = parse<Record<string, unknown>>(row.payload) ?? {}
      return { id: row.id, createdAt: row.created_at, project: payload }
    }),
    focus: {
      resumeGaps: latestAnalysis?.missingSkills ?? [],
      jobGaps: latestMatch?.missingSkills.map((item) => item.skill) ?? [],
    },
    insights,
  })
})

export default dashboard
