import { Hono } from 'hono'
import type { AppEnv } from '../types'
import { BASE_SYSTEM_PROMPT, asList, asText, callAiJson, clampScore } from '../lib/ai'
import { getProfile, profilePromptContext, rateLimit, recordUsage } from '../lib/db'
import { aiFailureResponse, guardAi } from '../lib/guard'
import { currentUser, jsonError, readBody, text } from '../lib/http'
import {
  FEED_SOURCES,
  buildLinkSources,
  dedupeKeyFor,
  detectSourceFromUrl,
  discoverJobs,
  roleKeyFor,
  sourceLabel,
} from '../lib/jobs'
import { requireAuth } from './auth'

const jobs = new Hono<AppEnv>()
jobs.use('*', requireAuth)

export const APPLICATION_STATUSES = [
  'tracked',
  'drafted',
  'approved',
  'applied',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
  'archived',
] as const

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

/** Legal moves. Approval and "applied" have their own guarded routes. */
const TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  tracked: ['drafted', 'archived', 'withdrawn'],
  drafted: ['tracked', 'archived', 'withdrawn'],
  approved: ['applied', 'drafted', 'archived', 'withdrawn'],
  applied: ['interview', 'offer', 'rejected', 'withdrawn', 'archived'],
  interview: ['offer', 'rejected', 'withdrawn', 'archived'],
  offer: ['withdrawn', 'archived'],
  rejected: ['archived'],
  withdrawn: ['archived'],
  archived: ['tracked'],
}

type ApplicationRow = {
  id: string
  user_id: string
  dedupe_key: string
  role_key: string
  source: string
  source_label: string | null
  external_id: string | null
  job_title: string
  company: string
  location: string | null
  remote: number
  employment_type: string | null
  salary: string | null
  job_url: string | null
  apply_url: string | null
  description: string | null
  tags: string | null
  match_score: number | null
  status: string
  notes: string | null
  applied_at: number | null
  created_at: number
  updated_at: number
}

type DraftRow = {
  id: string
  application_id: string
  user_id: string
  resume_text: string
  cover_letter: string
  match_summary: string | null
  match_score: number | null
  strengths: string | null
  gaps: string | null
  keywords: string | null
  approved: number
  approved_at: number | null
  created_at: number
  updated_at: number
}

function parseList(value: string | null, max = 20): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string').slice(0, max)
  } catch {
    return []
  }
}

function serialize(row: ApplicationRow, draft: DraftRow | null) {
  return {
    id: row.id,
    source: row.source,
    sourceLabel: row.source_label || sourceLabel(row.source),
    externalId: row.external_id,
    title: row.job_title,
    company: row.company,
    location: row.location ?? '',
    remote: row.remote === 1,
    employmentType: row.employment_type ?? '',
    salary: row.salary ?? '',
    url: row.job_url ?? '',
    applyUrl: row.apply_url ?? '',
    description: row.description ?? '',
    tags: parseList(row.tags),
    matchScore: draft?.match_score ?? row.match_score ?? 0,
    status: row.status,
    notes: row.notes ?? '',
    appliedAt: row.applied_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    draft: draft
      ? {
          approved: draft.approved === 1,
          approvedAt: draft.approved_at,
          matchScore: draft.match_score ?? 0,
          matchSummary: draft.match_summary ?? '',
          strengths: parseList(draft.strengths, 8),
          gaps: parseList(draft.gaps, 8),
          keywords: parseList(draft.keywords, 16),
          resumeText: draft.resume_text,
          coverLetter: draft.cover_letter,
          updatedAt: draft.updated_at,
        }
      : null,
  }
}

async function loadApplication(db: D1Database, userId: string, id: string) {
  return db
    .prepare('SELECT * FROM job_applications WHERE id = ? AND user_id = ?')
    .bind(id, userId)
    .first<ApplicationRow>()
}

async function loadDraft(db: D1Database, userId: string, applicationId: string) {
  return db
    .prepare('SELECT * FROM application_drafts WHERE application_id = ? AND user_id = ?')
    .bind(applicationId, userId)
    .first<DraftRow>()
}

async function addEvent(db: D1Database, userId: string, applicationId: string, status: string, note = '') {
  await db
    .prepare('INSERT INTO application_events (id, application_id, user_id, status, note, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), applicationId, userId, status, note.slice(0, 240), Date.now())
    .run()
}

/* ------------------------------- Discovery -------------------------------- */

jobs.get('/jobs/sources', async (c) => {
  const user = currentUser(c)
  const profile = await getProfile(c.env.DB, user.id)
  const role = text(c.req.query('role'), 80) || profile?.targetRole || ''
  return c.json({
    feeds: FEED_SOURCES,
    links: buildLinkSources(),
    role,
  })
})

jobs.post('/jobs/discover', async (c) => {
  const user = currentUser(c)
  const db = c.env.DB
  const limited = await rateLimit(db, `jobs:discover:${user.id}`, 30, 60 * 60 * 1000)
  if (!limited.allowed) {
    return jsonError(c, 429, 'rate_limited', 'You have run a lot of searches this hour. Please try again shortly.', {
      retryAfter: limited.retryAfter,
    })
  }

  const body = await readBody(c)
  const profile = await getProfile(db, user.id)
  const role = text(body.role, 80) || profile?.targetRole || ''
  if (!role) {
    return jsonError(c, 400, 'missing_role', 'Set a target role (or type one) so discovery knows what to look for.')
  }

  const result = await discoverJobs(db, {
    role,
    keywords: text(body.keywords, 200),
    location: text(body.location, 80),
    remoteOnly: body.remoteOnly === true,
    includeInternships: body.includeInternships === true,
    limit: 24,
  })

  const reachable = result.feedStatus.filter((feed) => feed.ok).length
  const note =
    result.jobs.length > 0
      ? 'Listings come live from the job boards below. Open the original posting to apply.'
      : reachable === 0
        ? 'The job boards did not respond just now. Use the platform links below, or add a posting manually.'
        : 'No listings matched that search. Try broader keywords or another location.'

  return c.json({
    role,
    jobs: result.jobs,
    links: result.links,
    feedStatus: result.feedStatus,
    note,
    fetchedAt: Date.now(),
  })
})

/* -------------------------------- Tracker --------------------------------- */

jobs.get('/jobs/applications', async (c) => {
  const user = currentUser(c)
  const rows = await c.env.DB.prepare(
    `SELECT a.*, d.id AS draft_id, d.resume_text, d.cover_letter, d.match_summary, d.match_score AS draft_score,
            d.strengths, d.gaps, d.keywords, d.approved, d.approved_at, d.created_at AS draft_created, d.updated_at AS draft_updated
     FROM job_applications a
     LEFT JOIN application_drafts d ON d.application_id = a.id
     WHERE a.user_id = ?
     ORDER BY a.updated_at DESC
     LIMIT 150`,
  )
    .bind(user.id)
    .all<ApplicationRow & Record<string, unknown>>()

  return c.json({
    applications: (rows.results ?? []).map((row) => {
      const draft =
        row.draft_id && typeof row.draft_id === 'string'
          ? ({
              id: row.draft_id as string,
              application_id: row.id,
              user_id: row.user_id,
              resume_text: (row.resume_text as string) ?? '',
              cover_letter: (row.cover_letter as string) ?? '',
              match_summary: (row.match_summary as string) ?? '',
              match_score: (row.draft_score as number) ?? 0,
              strengths: (row.strengths as string) ?? null,
              gaps: (row.gaps as string) ?? null,
              keywords: (row.keywords as string) ?? null,
              approved: (row.approved as number) ?? 0,
              approved_at: (row.approved_at as number) ?? null,
              created_at: (row.draft_created as number) ?? 0,
              updated_at: (row.draft_updated as number) ?? 0,
            } satisfies DraftRow)
          : null
      return serialize(row, draft)
    }),
  })
})

jobs.post('/jobs/track', async (c) => {
  const user = currentUser(c)
  const db = c.env.DB
  const body = await readBody(c)
  const source = body.job && typeof body.job === 'object' ? (body.job as Record<string, unknown>) : body

  const title = text(source.title, 140)
  const company = text(source.company, 120)
  if (!title || !company) {
    return jsonError(c, 422, 'missing_job_fields', 'A job needs at least a title and a company name.')
  }

  const jobUrl = text(source.url, 500)
  if (jobUrl && !/^https?:\/\//i.test(jobUrl)) {
    return jsonError(c, 422, 'invalid_url', 'The posting link must start with http:// or https://.')
  }

  const detected = jobUrl ? detectSourceFromUrl(jobUrl) : null
  const rawSource = text(source.source, 32).toLowerCase()
  const resolvedSource = detected ?? (rawSource || 'manual')
  const externalId = text(source.externalId, 160) || jobUrl || `${company}-${title}`
  const dedupeKey = dedupeKeyFor({ source: resolvedSource, externalId })
  const roleKey = roleKeyFor(company, title)

  const existing = await db
    .prepare('SELECT id, status, job_title, company FROM job_applications WHERE user_id = ? AND (dedupe_key = ? OR role_key = ?) LIMIT 1')
    .bind(user.id, dedupeKey, roleKey)
    .first<{ id: string; status: string; job_title: string; company: string }>()

  if (existing) {
    return jsonError(
      c,
      409,
      'duplicate_application',
      `You already track ${existing.job_title} at ${existing.company}. Open it in your tracker instead of adding it twice.`,
      { applicationId: existing.id, status: existing.status },
    )
  }

  const now = Date.now()
  const id = crypto.randomUUID()
  const keywordScore = body.keywordMatch !== undefined ? Math.max(0, Math.min(100, Number(body.keywordMatch) || 0)) : 0

  try {
    await db
      .prepare(
        `INSERT INTO job_applications
          (id, user_id, dedupe_key, role_key, source, source_label, external_id, job_title, company, location,
           remote, employment_type, salary, job_url, apply_url, description, tags, match_score, status, notes,
           applied_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'tracked', '', NULL, ?, ?)`,
      )
      .bind(
        id,
        user.id,
        dedupeKey,
        roleKey,
        resolvedSource,
        text(source.sourceLabel, 60) || sourceLabel(resolvedSource),
        externalId,
        title,
        company,
        text(source.location, 120),
        source.remote === true ? 1 : 0,
        text(source.employmentType, 60),
        text(source.salary, 80),
        jobUrl,
        text(source.applyUrl, 500) || jobUrl,
        text(source.description, 6000),
        JSON.stringify(asList(source.tags, 12, 60)),
        keywordScore,
        now,
        now,
      )
      .run()
  } catch (error) {
    // Two simultaneous requests can pass the SELECT above; the unique index is
    // the real guarantee, so report the winner as a duplicate instead of a 500.
    const raced = await db
      .prepare(
        'SELECT id, status, job_title, company FROM job_applications WHERE user_id = ? AND (dedupe_key = ? OR role_key = ?) LIMIT 1',
      )
      .bind(user.id, dedupeKey, roleKey)
      .first<{ id: string; status: string; job_title: string; company: string }>()
    if (raced) {
      return jsonError(
        c,
        409,
        'duplicate_application',
        `You already track ${raced.job_title} at ${raced.company}.`,
        { applicationId: raced.id, status: raced.status },
      )
    }
    throw error
  }

  await addEvent(db, user.id, id, 'tracked', 'Added to the tracker.')

  const row = await loadApplication(db, user.id, id)
  return c.json({ application: serialize(row as ApplicationRow, null) }, 201)
})

jobs.get('/jobs/applications/:id/apply-kit', async (c) => {
  const user = currentUser(c)
  const db = c.env.DB
  const row = await loadApplication(db, user.id, c.req.param('id'))
  if (!row) return jsonError(c, 404, 'not_found', 'That application could not be found.')

  const draft = await loadDraft(db, user.id, row.id)
  if (!draft) {
    return jsonError(c, 409, 'no_draft', 'Generate the tailored documents before opening the apply kit.')
  }
  if (draft.approved !== 1) {
    return jsonError(c, 409, 'approval_required', 'Review and approve the documents before using the apply kit.')
  }

  const profile = await getProfile(db, user.id)
  const headline = profile?.targetRole
    ? profile.skills.length
      ? `${profile.targetRole} · ${profile.skills.slice(0, 4).join(' · ')}`
      : profile.targetRole
    : row.job_title

  const fields = [
    { key: 'name', label: 'Full name', value: user.name },
    { key: 'email', label: 'Email', value: user.email },
    { key: 'headline', label: 'Headline', value: headline },
    { key: 'role', label: 'Applying for', value: `${row.job_title} · ${row.company}` },
    { key: 'education', label: 'Education', value: profile?.education ?? '' },
    { key: 'experience', label: 'Experience', value: profile?.experience ?? '' },
    { key: 'skills', label: 'Skills', value: (profile?.skills ?? []).join(', ') },
    { key: 'location', label: 'Location', value: row.location || 'Open to remote' },
  ].filter((field) => field.value)

  return c.json({
    applicationId: row.id,
    applyUrl: row.apply_url || row.job_url || '',
    jobTitle: row.job_title,
    company: row.company,
    source: row.source,
    sourceLabel: row.source_label || sourceLabel(row.source),
    fields,
    resumeText: draft.resume_text,
    coverLetter: draft.cover_letter,
    checklist: [
      'Open the original posting and confirm it is still accepting applications.',
      'Paste the tailored resume content into the site’s resume field, or upload your edited copy.',
      'Use the cover letter text where the form offers a message or cover letter box.',
      'Copy the name, email, headline and skills fields with one click each.',
      'Before submitting, re-read every generated line and remove anything untrue.',
      'After you submit, mark the application as applied so you never send it twice.',
    ],
  })
})

jobs.get('/jobs/applications/:id', async (c) => {
  const user = currentUser(c)
  const row = await loadApplication(c.env.DB, user.id, c.req.param('id'))
  if (!row) return jsonError(c, 404, 'not_found', 'That application could not be found.')

  const [draft, events] = await Promise.all([
    loadDraft(c.env.DB, user.id, row.id),
    c.env.DB.prepare(
      'SELECT id, status, note, created_at FROM application_events WHERE application_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 40',
    )
      .bind(row.id, user.id)
      .all<{ id: string; status: string; note: string | null; created_at: number }>(),
  ])

  return c.json({
    application: serialize(row, draft),
    events: (events.results ?? []).map((event) => ({
      id: event.id,
      status: event.status,
      note: event.note ?? '',
      createdAt: event.created_at,
    })),
  })
})

jobs.patch('/jobs/applications/:id', async (c) => {
  const user = currentUser(c)
  const db = c.env.DB
  const row = await loadApplication(db, user.id, c.req.param('id'))
  if (!row) return jsonError(c, 404, 'not_found', 'That application could not be found.')

  const body = await readBody(c)
  const updates: string[] = []
  const values: unknown[] = []
  const now = Date.now()
  let nextStatus: ApplicationStatus | null = null
  let note = ''

  const statusRaw = text(body.status, 24)
  if (statusRaw && statusRaw !== row.status) {
    const target = APPLICATION_STATUSES.find((status) => status === statusRaw)
    if (!target) return jsonError(c, 422, 'invalid_status', 'That application status is not supported.')
    if (target === 'approved') {
      return jsonError(c, 422, 'use_approve', 'Use the review step to approve tailored documents.')
    }
    if (target === 'applied') {
      const draft = await loadDraft(db, user.id, row.id)
      if (!draft || draft.approved !== 1) {
        return jsonError(
          c,
          409,
          'approval_required',
          'Generate the tailored documents and approve them before marking this application as applied.',
        )
      }
      const duplicate = await db
        .prepare(
          `SELECT id, job_title, company FROM job_applications
           WHERE user_id = ? AND id <> ? AND role_key = ? AND status IN ('applied', 'interview', 'offer')
           LIMIT 1`,
        )
        .bind(user.id, row.id, row.role_key)
        .first<{ id: string; job_title: string; company: string }>()
      if (duplicate) {
        return jsonError(
          c,
          409,
          'duplicate_application',
          `You have already applied to ${duplicate.job_title} at ${duplicate.company}. Duplicate applications are blocked.`,
          { applicationId: duplicate.id },
        )
      }
      updates.push('applied_at = ?')
      values.push(now)
    }

    const allowed = TRANSITIONS[row.status as ApplicationStatus] ?? []
    if (!allowed.includes(target)) {
      return jsonError(
        c,
        422,
        'invalid_transition',
        `An application cannot move from “${row.status}” to “${target}”.`,
      )
    }

    nextStatus = target
    updates.push('status = ?')
    values.push(target)
    note = text(body.note, 240)
  }

  if (body.notes !== undefined) {
    updates.push('notes = ?')
    values.push(text(body.notes, 2000))
  }

  if (updates.length === 0) {
    return jsonError(c, 400, 'nothing_to_update', 'Send a status or a note to update this application.')
  }

  updates.push('updated_at = ?')
  values.push(now)
  values.push(row.id, user.id)

  await db.prepare(`UPDATE job_applications SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`).bind(...values).run()

  if (nextStatus) {
    await addEvent(db, user.id, row.id, nextStatus, note)
  }

  const [fresh, draft] = await Promise.all([loadApplication(db, user.id, row.id), loadDraft(db, user.id, row.id)])
  return c.json({ application: serialize(fresh as ApplicationRow, draft) })
})

jobs.delete('/jobs/applications/:id', async (c) => {
  const user = currentUser(c)
  const id = c.req.param('id')
  const row = await loadApplication(c.env.DB, user.id, id)
  if (!row) return jsonError(c, 404, 'not_found', 'That application could not be found.')

  await c.env.DB.prepare('DELETE FROM application_drafts WHERE application_id = ? AND user_id = ?').bind(id, user.id).run()
  await c.env.DB.prepare('DELETE FROM application_events WHERE application_id = ? AND user_id = ?').bind(id, user.id).run()
  await c.env.DB.prepare('DELETE FROM job_applications WHERE id = ? AND user_id = ?').bind(id, user.id).run()
  return c.json({ ok: true })
})

/* --------------------------- Tailored documents --------------------------- */

type GeneratedDocuments = {
  matchScore: number
  matchSummary: string
  strengths: string[]
  gaps: string[]
  keywords: string[]
  tailoredResume: string
  coverLetter: string
}

function normalizeDocuments(data: Record<string, unknown>): GeneratedDocuments {
  return {
    matchScore: clampScore(data.matchScore),
    matchSummary: asText(data.matchSummary, 900),
    strengths: asList(data.strengths, 6, 160),
    gaps: asList(data.gaps, 6, 160),
    keywords: asList(data.keywords, 14, 40),
    tailoredResume: asText(data.tailoredResume, 9000),
    coverLetter: asText(data.coverLetter, 4000),
  }
}

jobs.post('/jobs/applications/:id/draft', async (c) => {
  const guard = await guardAi(c, 'application-draft')
  if (guard) return guard

  const user = currentUser(c)
  const db = c.env.DB
  const row = await loadApplication(db, user.id, c.req.param('id'))
  if (!row) return jsonError(c, 404, 'not_found', 'That application could not be found.')

  const profile = await getProfile(db, user.id)
  const latest = await db
    .prepare('SELECT resume_text FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
    .bind(user.id)
    .first<{ resume_text: string }>()

  const body = await readBody(c)
  const resumeText = text(body.resumeText, 20_000) || latest?.resume_text || ''
  if (resumeText.length < 150) {
    return jsonError(
      c,
      422,
      'missing_resume',
      'Analyze your resume first (or paste it here), so the tailored documents can use your real experience.',
    )
  }

  const jobDescription = row.description?.trim() || `${row.job_title} at ${row.company}`
  const prompt = `CANDIDATE PROFILE:
${profilePromptContext(profile)}

CANDIDATE RESUME (the only source of truth about their experience):
"""
${resumeText}
"""

TARGET JOB:
Title: ${row.job_title}
Company: ${row.company}
Location: ${row.location || 'not stated'}
Posting:
"""
${jobDescription.slice(0, 7000)}
"""

Produce a tailored application package for THIS job.

Hard rules:
- Use only facts that appear in the resume or profile. Never invent employers, dates, degrees, metrics, certifications or skills.
- If the resume lacks something the job wants, say so in "gaps" instead of adding it.
- Keep every employer, role title and date exactly as written in the resume.
- The tailored resume must stay truthful: reorder and rephrase real content, mirror the job's keywords where the resume already supports them.
- The cover letter must be 150-230 words, specific to this company and role, no clichés, and sound like a real person.

Return JSON with exactly these keys:
{
  "matchScore": integer 0-100,
  "matchSummary": string (2-3 sentences: why this candidate fits and the main gap),
  "strengths": [3-5 short strings, each tied to resume evidence],
  "gaps": [2-5 short strings, honest missing requirements],
  "keywords": [6-14 keywords from the posting the candidate genuinely covers],
  "tailoredResume": string (plain text with clear section headings: SUMMARY, SKILLS, EXPERIENCE, PROJECTS, EDUCATION — only sections the resume supports; 250-450 words),
  "coverLetter": string (plain text, 150-230 words, addressed to the hiring team)
}`

  const result = await callAiJson(c.env, { system: BASE_SYSTEM_PROMPT, user: prompt, maxTokens: 2900 })
  if (!result.ok) return aiFailureResponse(c, result.error)

  const generated = normalizeDocuments(result.data)
  if (generated.tailoredResume.length < 120 || generated.coverLetter.length < 80) {
    return jsonError(c, 502, 'invalid_draft', 'The generated documents came back incomplete. Please retry.')
  }

  const now = Date.now()
  await db
    .prepare(
      `INSERT INTO application_drafts
        (id, application_id, user_id, resume_text, cover_letter, match_summary, match_score, strengths, gaps, keywords,
         approved, approved_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)
       ON CONFLICT(application_id) DO UPDATE SET
         resume_text = excluded.resume_text,
         cover_letter = excluded.cover_letter,
         match_summary = excluded.match_summary,
         match_score = excluded.match_score,
         strengths = excluded.strengths,
         gaps = excluded.gaps,
         keywords = excluded.keywords,
         approved = 0,
         approved_at = NULL,
         updated_at = excluded.updated_at`,
    )
    .bind(
      crypto.randomUUID(),
      row.id,
      user.id,
      generated.tailoredResume,
      generated.coverLetter,
      generated.matchSummary,
      generated.matchScore,
      JSON.stringify(generated.strengths),
      JSON.stringify(generated.gaps),
      JSON.stringify(generated.keywords),
      now,
      now,
    )
    .run()

  const nextStatus = row.status === 'tracked' ? 'drafted' : row.status
  await db
    .prepare('UPDATE job_applications SET match_score = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .bind(generated.matchScore, nextStatus, now, row.id, user.id)
    .run()

  await addEvent(
    db,
    user.id,
    row.id,
    'drafted',
    generated.gaps.length
      ? `Documents drafted. Honest gaps: ${generated.gaps.slice(0, 3).join(', ')}.`
      : 'Documents drafted and ready for review.',
  )
  await recordUsage(db, user.id, 'ai:application-draft')

  const [fresh, draft] = await Promise.all([loadApplication(db, user.id, row.id), loadDraft(db, user.id, row.id)])
  return c.json({ application: serialize(fresh as ApplicationRow, draft) })
})

jobs.post('/jobs/applications/:id/approve', async (c) => {
  const user = currentUser(c)
  const db = c.env.DB
  const row = await loadApplication(db, user.id, c.req.param('id'))
  if (!row) return jsonError(c, 404, 'not_found', 'That application could not be found.')

  const draft = await loadDraft(db, user.id, row.id)
  if (!draft) {
    return jsonError(c, 409, 'no_draft', 'Generate the tailored documents before approving them.')
  }

  const body = await readBody(c)
  const resumeText = text(body.resumeText, 9000) || draft.resume_text
  const coverLetter = text(body.coverLetter, 4000) || draft.cover_letter

  if (resumeText.length < 120) {
    return jsonError(c, 422, 'resume_too_short', 'The tailored resume needs at least a few lines before approval.')
  }
  if (coverLetter.length < 80) {
    return jsonError(c, 422, 'cover_letter_too_short', 'The cover letter needs at least a couple of sentences.')
  }

  const now = Date.now()
  await db
    .prepare(
      `UPDATE application_drafts
       SET resume_text = ?, cover_letter = ?, approved = 1, approved_at = ?, updated_at = ?
       WHERE application_id = ? AND user_id = ?`,
    )
    .bind(resumeText, coverLetter, now, now, row.id, user.id)
    .run()

  const nextStatus = row.status === 'tracked' || row.status === 'drafted' ? 'approved' : row.status
  await db
    .prepare('UPDATE job_applications SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .bind(nextStatus, now, row.id, user.id)
    .run()

  await addEvent(db, user.id, row.id, 'approved', 'Documents reviewed and approved.')
  await recordUsage(db, user.id, 'jobs:approve')

  const [fresh, updatedDraft] = await Promise.all([loadApplication(db, user.id, row.id), loadDraft(db, user.id, row.id)])
  return c.json({ application: serialize(fresh as ApplicationRow, updatedDraft) })
})

export default jobs
