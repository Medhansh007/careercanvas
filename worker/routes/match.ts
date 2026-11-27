import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { BASE_SYSTEM_PROMPT, asList, asObjects, asText, callAiJson, clampScore } from '../lib/ai'
import { getProfile, profilePromptContext, recordUsage } from '../lib/db'
import { aiFailureResponse, guardAi } from '../lib/guard'
import { currentUser, jsonError, readBody, text } from '../lib/http'
import { requireAuth } from './auth'

const match = new Hono<AppEnv>()
match.use('*', requireAuth)

export type JobMatch = {
  matchScore: number
  summary: string
  matchingSkills: string[]
  missingSkills: { skill: string; priority: 'High' | 'Medium' | 'Low'; why: string }[]
  relevantProjects: string[]
  skillsToLearn: string[]
  interviewChecklist: string[]
  plan: { week: string; focus: string; actions: string[] }[]
}

function normalize(data: Record<string, unknown>): JobMatch {
  return {
    matchScore: clampScore(data.matchScore),
    summary: asText(data.summary, 1200),
    matchingSkills: asList(data.matchingSkills, 16, 80),
    missingSkills: asObjects(
      data.missingSkills,
      (item) => {
        const skill = asText(item.skill, 80)
        if (!skill) return null
        const raw = asText(item.priority, 10).toLowerCase()
        const priority: 'High' | 'Medium' | 'Low' = raw.startsWith('h') ? 'High' : raw.startsWith('l') ? 'Low' : 'Medium'
        return { skill, priority, why: asText(item.why, 260) }
      },
      14,
    ),
    relevantProjects: asList(data.relevantProjects, 6, 200),
    skillsToLearn: asList(data.skillsToLearn, 12, 80),
    interviewChecklist: asList(data.interviewChecklist, 12, 200),
    plan: asObjects(
      data.plan,
      (item) => {
        const week = asText(item.week, 40) || 'Next step'
        const focus = asText(item.focus, 160)
        const actions = asList(item.actions, 5, 200)
        return focus ? { week, focus, actions } : null
      },
      6,
    ),
  }
}

match.post('/ai/match', async (c) => {
  const guard = await guardAi(c, 'match')
  if (guard) return guard

  const user = currentUser(c)
  const body = await readBody(c)
  const jobDescription = text(body.jobDescription, 9_000)
  const jobTitle = text(body.jobTitle, 100)
  const company = text(body.company, 100)
  const profile = await getProfile(c.env.DB, user.id)

  if (jobDescription.length < 120) {
    return jsonError(
      c,
      422,
      'jd_too_short',
      'Paste the full job description (120 characters or more) so the matching is meaningful.',
    )
  }

  let resumeText = text(body.resumeText, 20_000)
  if (resumeText.length < 100) {
    const latest = await c.env.DB.prepare(
      'SELECT resume_text FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
    )
      .bind(user.id)
      .first<{ resume_text: string }>()
    resumeText = latest?.resume_text ?? ''
  }

  if (!resumeText && (profile?.skills.length ?? 0) === 0) {
    return jsonError(c, 400, 'missing_resume', 'Add a resume or at least one skill to your profile before matching.')
  }

  const prompt = `CANDIDATE PROFILE:
${profilePromptContext(profile)}

${resumeText ? `CANDIDATE RESUME:\n"""\n${resumeText}\n"""\n` : ''}
TARGET JOB${jobTitle ? ` — ${jobTitle}` : ''}${company ? ` at ${company}` : ''}:
"""
${jobDescription}
"""

Compare the candidate with this job description. Be realistic and specific; never assume skills that are not evidenced.
Return JSON with exactly these keys:
{
  "matchScore": integer 0-100,
  "summary": string (2-3 sentences explaining the score and the main gap),
  "matchingSkills": [skills the candidate evidences that the job asks for],
  "missingSkills": [{"skill": string, "priority": "High"|"Medium"|"Low", "why": string}] (3-8),
  "relevantProjects": [up to 4 short descriptions of projects this candidate could highlight or build to prove fit],
  "skillsToLearn": [ordered list of the highest-leverage skills to learn next],
  "interviewChecklist": [6-10 concrete preparation steps tied to this job description],
  "plan": [{"week": "Week 1", "focus": string, "actions": [2-4 strings]}] (3-5 entries)
}`

  const result = await callAiJson(c.env, { system: BASE_SYSTEM_PROMPT, user: prompt, maxTokens: 2800 })
  if (!result.ok) return aiFailureResponse(c, result.error)

  const analysis = normalize(result.data)
  const id = crypto.randomUUID()
  const createdAt = Date.now()

  await c.env.DB.prepare(
    `INSERT INTO job_matches (id, user_id, job_title, company, job_description, match_score, payload, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, user.id, jobTitle, company, jobDescription, analysis.matchScore, JSON.stringify(analysis), createdAt)
    .run()
  await recordUsage(c.env.DB, user.id, 'ai:match')

  return c.json({ id, createdAt, jobTitle, company, analysis })
})

match.get('/match/history', async (c) => {
  const user = currentUser(c)
  const rows = await c.env.DB.prepare(
    `SELECT id, job_title, company, match_score, created_at FROM job_matches WHERE user_id = ? ORDER BY created_at DESC LIMIT 12`,
  )
    .bind(user.id)
    .all<{ id: string; job_title: string; company: string; match_score: number; created_at: number }>()

  return c.json({
    matches: (rows.results ?? []).map((row) => ({
      id: row.id,
      jobTitle: row.job_title,
      company: row.company,
      matchScore: row.match_score,
      createdAt: row.created_at,
    })),
  })
})

export default match
