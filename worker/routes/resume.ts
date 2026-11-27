import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { BASE_SYSTEM_PROMPT, asList, asObjects, asText, callAiJson, clampScore } from '../lib/ai'
import { getProfile, recordUsage } from '../lib/db'
import { aiFailureResponse, guardAi } from '../lib/guard'
import { currentUser, jsonError, readBody, text } from '../lib/http'
import { requireAuth } from './auth'

const resume = new Hono<AppEnv>()
resume.use('*', requireAuth)

export type ResumeAnalysis = {
  score: number
  summary: string
  strengths: string[]
  weaknesses: string[]
  missingSkills: string[]
  suggestions: { title: string; detail: string }[]
  improvedBullets: { before: string; after: string }[]
  dimensions: { clarity: number; impact: number; relevance: number; keywords: number }
  atsNotes: string
}

function normalize(data: Record<string, unknown>): ResumeAnalysis {
  const dims = (data.dimensions ?? {}) as Record<string, unknown>
  return {
    score: clampScore(data.score),
    summary: asText(data.summary, 1500),
    strengths: asList(data.strengths, 8, 260),
    weaknesses: asList(data.weaknesses, 8, 260),
    missingSkills: asList(data.missingSkills, 12, 80),
    suggestions: asObjects(
      data.suggestions,
      (item) => {
        const title = asText(item.title, 140)
        const detail = asText(item.detail, 500)
        return title && detail ? { title, detail } : null
      },
      6,
    ),
    improvedBullets: asObjects(
      data.improvedBullets,
      (item) => {
        const before = asText(item.before, 400)
        const after = asText(item.after, 600)
        return before && after ? { before, after } : null
      },
      6,
    ),
    dimensions: {
      clarity: clampScore(dims.clarity),
      impact: clampScore(dims.impact),
      relevance: clampScore(dims.relevance),
      keywords: clampScore(dims.keywords),
    },
    atsNotes: asText(data.atsNotes, 900),
  }
}

resume.post('/ai/resume', async (c) => {
  const guard = await guardAi(c, 'resume')
  if (guard) return guard

  const body = await readBody(c)
  const resumeText = text(body.resumeText, 20_000)
  const jobDescription = text(body.jobDescription, 8_000)
  const profile = await getProfile(c.env.DB, currentUser(c).id)
  const targetRole = text(body.targetRole, 80) || profile?.targetRole || ''

  if (resumeText.length < 200) {
    return jsonError(
      c,
      422,
      'resume_too_short',
      'Add at least a few lines of your resume (200 characters or more) so the analysis has something to work with.',
    )
  }
  if (!targetRole) {
    return jsonError(c, 400, 'missing_role', 'Choose the role you are targeting before analyzing.')
  }

  const prompt = `TARGET ROLE: ${targetRole}
CANDIDATE CONTEXT:
${profile ? `Education: ${profile.education || 'unknown'} | Experience: ${profile.experience || 'unknown'}` : 'No profile on file.'}
${jobDescription ? `\nJOB DESCRIPTION TO MATCH AGAINST:\n"""\n${jobDescription}\n"""\n` : ''}
RESUME TEXT:
"""
${resumeText}
"""

Analyse this resume honestly for the target role and return JSON with exactly these keys:
{
  "score": integer 0-100 (overall quality for this role，),
  "summary": string (2-3 sentences, direct and specific),
  "strengths": [3-6 short strings],
  "weaknesses": [3-6 short strings],
  "missingSkills": [3-10 specific skills or keywords the target role expects but the resume lacks],
  "suggestions": [{"title": string, "detail": string}] (3-6 concrete edits),
  "improvedBullets": [{"before": string, "after": string}] (2-5 pairs; "before" must quote a real line from the resume, "after" rewrites it with measurable impact),
  "dimensions": {"clarity": 0-100, "impact": 0-100, "relevance": 0-100, "keywords": 0-100},
  "atsNotes": string (2-3 sentences about parseability, formatting and keyword coverage)
}
Scoring guide: 90+ exceptional and tailored; 75-89 strong with small gaps; 60-74 usable but generic; below 60 needs a rewrite. These are estimates, not an ATS verdict.`

  const result = await callAiJson(c.env, {
    system: BASE_SYSTEM_PROMPT,
    user: prompt,
    maxTokens: 2600,
  })
  if (!result.ok) return aiFailureResponse(c, result.error)

  const analysis = normalize(result.data)
  const id = crypto.randomUUID()
  const createdAt = Date.now()
  const user = currentUser(c)

  await c.env.DB.prepare(
    `INSERT INTO resume_analyses (id, user_id, target_role, resume_text, job_description, score, payload, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, user.id, targetRole, resumeText, jobDescription, analysis.score, JSON.stringify(analysis), createdAt)
    .run()
  await recordUsage(c.env.DB, user.id, 'ai:resume')

  return c.json({ id, createdAt, targetRole, analysis })
})

resume.get('/resume/history', async (c) => {
  const user = currentUser(c)
  const rows = await c.env.DB.prepare(
    `SELECT id, target_role, score, created_at FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 12`,
  )
    .bind(user.id)
    .all<{ id: string; target_role: string; score: number; created_at: number }>()

  return c.json({
    analyses: (rows.results ?? []).map((row) => ({
      id: row.id,
      targetRole: row.target_role,
      score: row.score,
      createdAt: row.created_at,
    })),
  })
})

resume.get('/resume/:id', async (c) => {
  const user = currentUser(c)
  const row = await c.env.DB.prepare('SELECT * FROM resume_analyses WHERE id = ? AND user_id = ?')
    .bind(c.req.param('id'), user.id)
    .first<{ id: string; target_role: string; created_at: number; payload: string }>()

  if (!row) return jsonError(c, 404, 'not_found', 'That analysis could not be found.')
  return c.json({
    id: row.id,
    targetRole: row.target_role,
    createdAt: row.created_at,
    analysis: safeParse<ResumeAnalysis>(row.payload),
  })
})

function safeParse<T>(value: string): T | null {
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

export default resume
