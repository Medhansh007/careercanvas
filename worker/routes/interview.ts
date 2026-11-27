import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { BASE_SYSTEM_PROMPT, asList, asText, callAiJson, clampScore } from '../lib/ai'
import { getProfile, profilePromptContext, recordUsage } from '../lib/db'
import { aiFailureResponse, guardAi } from '../lib/guard'
import { currentUser, jsonError, readBody, text } from '../lib/http'
import { requireAuth } from './auth'

const interview = new Hono<AppEnv>()
interview.use('*', requireAuth)

const CATEGORIES = ['Technical', 'HR', 'Behavioral', 'Project-based']
const DIFFICULTIES = ['Junior', 'Mid-level', 'Senior']

type Question = { question: string; focus: string }

interview.post('/ai/interview/questions', async (c) => {
  const guard = await guardAi(c, 'interview-questions')
  if (guard) return guard

  const user = currentUser(c)
  const body = await readBody(c)
  const profile = await getProfile(c.env.DB, user.id)
  const role = text(body.role, 80) || profile?.targetRole || ''
  const categoryRaw = text(body.category, 40)
  const category = CATEGORIES.find((item) => item.toLowerCase() === categoryRaw.toLowerCase()) ?? 'Technical'
  const difficultyRaw = text(body.difficulty, 40)
  const difficulty = DIFFICULTIES.find((item) => item.toLowerCase() === difficultyRaw.toLowerCase()) ?? 'Junior'

  if (!role) return jsonError(c, 400, 'missing_role', 'Choose the role you are interviewing for.')

  const prompt = `CANDIDATE PROFILE:
${profilePromptContext(profile)}

INTERVIEW: ${category} interview for the role of ${role}, ${difficulty} level.

Generate 6 realistic interview questions a real interviewer would ask for this role and category. Mix warm-up and deeper questions. For behavioural questions, expect STAR-format answers.
Return JSON exactly:
{
  "questions": [
    {"question": string, "focus": string (what the interviewer is assessing, max 20 words)}
  ]
}`

  const result = await callAiJson(c.env, { system: BASE_SYSTEM_PROMPT, user: prompt, maxTokens: 1400 })
  if (!result.ok) return aiFailureResponse(c, result.error)

  const rawQuestions = Array.isArray(result.data.questions) ? result.data.questions : []
  const questions: Question[] = []
  for (const item of rawQuestions.slice(0, 8)) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const question = asText(record.question, 400)
    if (!question) continue
    questions.push({ question, focus: asText(record.focus, 200) })
  }
  if (questions.length === 0) {
    return jsonError(c, 502, 'invalid_questions', 'The interview questions came back empty. Please retry.')
  }

  const id = crypto.randomUUID()
  const createdAt = Date.now()
  await c.env.DB.prepare(
    'INSERT INTO interview_sessions (id, user_id, role, category, difficulty, questions, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(id, user.id, role, category, difficulty, JSON.stringify(questions), createdAt)
    .run()
  await recordUsage(c.env.DB, user.id, 'ai:interview-questions')

  return c.json({ sessionId: id, createdAt, role, category, difficulty, questions })
})

interview.post('/ai/interview/feedback', async (c) => {
  const guard = await guardAi(c, 'interview-feedback')
  if (guard) return guard

  const user = currentUser(c)
  const body = await readBody(c)
  const sessionId = text(body.sessionId, 64)
  const question = text(body.question, 500)
  const answer = text(body.answer, 4_000)

  const session = await c.env.DB.prepare('SELECT role, category, difficulty FROM interview_sessions WHERE id = ? AND user_id = ?')
    .bind(sessionId, user.id)
    .first<{ role: string; category: string; difficulty: string }>()
  if (!session) return jsonError(c, 404, 'not_found', 'That interview session could not be found.')
  if (answer.length < 20) {
    return jsonError(c, 422, 'answer_too_short', 'Write a fuller answer (at least 20 characters) to get useful feedback.')
  }

  const prompt = `INTERVIEW CONTEXT: ${session.category} interview for ${session.role} (${session.difficulty} level).

QUESTION:
${question}

CANDIDATE ANSWER:
"""
${answer}
"""

Evaluate the answer as a hiring manager would. Be direct but constructive. Never invent experience the candidate did not mention.
Return JSON exactly:
{
  "score": integer 0-100,
  "feedback": string (3-5 sentences of specific feedback),
  "strengths": [2-4 strings],
  "weaknesses": [2-4 strings],
  "improvedAnswer": string (a stronger rewritten answer using only the candidate's own facts, 80-220 words),
  "followUps": [2-4 follow-up questions the interviewer might ask]
}`

  const result = await callAiJson(c.env, { system: BASE_SYSTEM_PROMPT, user: prompt, maxTokens: 2200 })
  if (!result.ok) return aiFailureResponse(c, result.error)

  const feedback = {
    score: clampScore(result.data.score),
    feedback: asText(result.data.feedback, 1600),
    strengths: asList(result.data.strengths, 5, 240),
    weaknesses: asList(result.data.weaknesses, 5, 240),
    improvedAnswer: asText(result.data.improvedAnswer, 2400),
    followUps: asList(result.data.followUps, 5, 240),
  }

  const id = crypto.randomUUID()
  await c.env.DB.prepare(
    `INSERT INTO interview_answers (id, session_id, user_id, question, answer, feedback, score, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, sessionId, user.id, question, answer, JSON.stringify(feedback), feedback.score, Date.now())
    .run()
  await recordUsage(c.env.DB, user.id, 'ai:interview-feedback')

  return c.json({ id, feedback })
})

interview.get('/interview/sessions', async (c) => {
  const user = currentUser(c)
  const sessions = await c.env.DB.prepare(
    `SELECT s.id, s.role, s.category, s.difficulty, s.created_at,
            (SELECT COUNT(*) FROM interview_answers a WHERE a.session_id = s.id) AS answered,
            (SELECT AVG(score) FROM interview_answers a WHERE a.session_id = s.id) AS avg_score
     FROM interview_sessions s WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 12`,
  )
    .bind(user.id)
    .all<{ id: string; role: string; category: string; difficulty: string; created_at: number; answered: number; avg_score: number | null }>()

  return c.json({
    sessions: (sessions.results ?? []).map((row) => ({
      id: row.id,
      role: row.role,
      category: row.category,
      difficulty: row.difficulty,
      createdAt: row.created_at,
      answered: row.answered,
      avgScore: row.avg_score ? Math.round(row.avg_score) : null,
    })),
  })
})

interview.get('/interview/sessions/:id', async (c) => {
  const user = currentUser(c)
  const row = await c.env.DB.prepare('SELECT * FROM interview_sessions WHERE id = ? AND user_id = ?')
    .bind(c.req.param('id'), user.id)
    .first<{ id: string; role: string; category: string; difficulty: string; questions: string; created_at: number }>()
  if (!row) return jsonError(c, 404, 'not_found', 'That interview session could not be found.')

  const answers = await c.env.DB.prepare(
    'SELECT id, question, answer, feedback, score, created_at FROM interview_answers WHERE session_id = ? ORDER BY created_at ASC',
  )
    .bind(row.id)
    .all<{ id: string; question: string; answer: string; feedback: string; score: number; created_at: number }>()

  let questions: Question[] = []
  try {
    const parsed = JSON.parse(row.questions)
    if (Array.isArray(parsed)) questions = parsed as Question[]
  } catch {
    questions = []
  }

  return c.json({
    session: {
      id: row.id,
      role: row.role,
      category: row.category,
      difficulty: row.difficulty,
      createdAt: row.created_at,
      questions,
      answers: (answers.results ?? []).map((answer) => {
        let feedback: unknown = null
        try {
          feedback = JSON.parse(answer.feedback)
        } catch {
          feedback = null
        }
        return { ...answer, feedback }
      }),
    },
  })
})

export default interview
