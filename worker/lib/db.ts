/**
 * D1 schema. Created idempotently on the first request so a fresh database
 * (local or hosted) bootstraps itself without a manual migration step.
 */

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    recovery_hash TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS profiles (
    user_id TEXT PRIMARY KEY,
    education TEXT,
    experience TEXT,
    target_role TEXT,
    skills TEXT,
    hours_per_week INTEGER,
    timeline TEXT,
    goals TEXT,
    onboarded INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS resume_analyses (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    target_role TEXT,
    resume_text TEXT,
    job_description TEXT,
    score INTEGER,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_resume_user ON resume_analyses(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS job_matches (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    job_title TEXT,
    company TEXT,
    job_description TEXT,
    match_score INTEGER,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_match_user ON job_matches(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS roadmaps (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    target_role TEXT,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_roadmap_user ON roadmaps(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS roadmap_tasks (
    id TEXT PRIMARY KEY,
    roadmap_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    stage_index INTEGER NOT NULL,
    task_index INTEGER NOT NULL,
    title TEXT,
    done INTEGER NOT NULL DEFAULT 0,
    completed_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_roadmap ON roadmap_tasks(roadmap_id)`,
  `CREATE TABLE IF NOT EXISTS saved_projects (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_saved_projects_user ON saved_projects(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS interview_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    role TEXT,
    category TEXT,
    difficulty TEXT,
    questions TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_interview_user ON interview_sessions(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS interview_answers (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    feedback TEXT,
    score INTEGER,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_answers_session ON interview_answers(session_id)`,
  `CREATE TABLE IF NOT EXISTS usage_events (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    feature TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_usage_user ON usage_events(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    reset_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS job_applications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    dedupe_key TEXT NOT NULL,
    role_key TEXT NOT NULL,
    source TEXT NOT NULL,
    source_label TEXT,
    external_id TEXT,
    job_title TEXT NOT NULL,
    company TEXT NOT NULL,
    location TEXT,
    remote INTEGER NOT NULL DEFAULT 0,
    employment_type TEXT,
    salary TEXT,
    job_url TEXT,
    apply_url TEXT,
    description TEXT,
    tags TEXT,
    match_score INTEGER,
    status TEXT NOT NULL DEFAULT 'tracked',
    notes TEXT,
    applied_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_app_dedupe ON job_applications(user_id, dedupe_key)`,
  `CREATE INDEX IF NOT EXISTS idx_app_user ON job_applications(user_id, updated_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_app_role ON job_applications(user_id, role_key)`,
  `CREATE TABLE IF NOT EXISTS application_drafts (
    id TEXT PRIMARY KEY,
    application_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    resume_text TEXT NOT NULL,
    cover_letter TEXT NOT NULL,
    match_summary TEXT,
    match_score INTEGER,
    strengths TEXT,
    gaps TEXT,
    keywords TEXT,
    approved INTEGER NOT NULL DEFAULT 0,
    approved_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_draft_app ON application_drafts(application_id)`,
  `CREATE TABLE IF NOT EXISTS application_events (
    id TEXT PRIMARY KEY,
    application_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    status TEXT NOT NULL,
    note TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_events_app ON application_events(application_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS feed_cache (
    key TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    fetched_at INTEGER NOT NULL
  )`,
]

let schemaPromise: Promise<void> | null = null

export function ensureSchema(db: D1Database): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      for (const sql of STATEMENTS) {
        await db.prepare(sql).run()
      }
    })().catch((err) => {
      schemaPromise = null
      throw err
    })
  }
  return schemaPromise
}

/** Fixed-window rate limiter backed by D1. */
export async function rateLimit(
  db: D1Database,
  key: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; retryAfter: number }> {
  const now = Date.now()
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN reset_at <= ? THEN 1 ELSE count + 1 END,
         reset_at = CASE WHEN reset_at <= ? THEN ? ELSE reset_at END
       RETURNING count, reset_at`,
    )
    .bind(key, now + windowMs, now, now, now + windowMs)
    .first<{ count: number; reset_at: number }>()

  const count = row?.count ?? 1
  const resetAt = row?.reset_at ?? now + windowMs
  return { allowed: count <= limit, retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)) }
}

export async function recordUsage(db: D1Database, userId: string, feature: string): Promise<void> {
  await db
    .prepare('INSERT INTO usage_events (id, user_id, feature, created_at) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), userId, feature, Date.now())
    .run()
}

export async function aiUsageToday(db: D1Database, userId: string): Promise<number> {
  const since = Date.now() - 24 * 60 * 60 * 1000
  const row = await db
    .prepare(`SELECT COUNT(*) AS n FROM usage_events WHERE user_id = ? AND feature LIKE 'ai:%' AND created_at >= ?`)
    .bind(userId, since)
    .first<{ n: number }>()
  return row?.n ?? 0
}

export type ProfileRow = {
  user_id: string
  education: string | null
  experience: string | null
  target_role: string | null
  skills: string | null
  hours_per_week: number | null
  timeline: string | null
  goals: string | null
  onboarded: number
  updated_at: number
}

export type Profile = {
  education: string
  experience: string
  targetRole: string
  skills: string[]
  hoursPerWeek: number
  timeline: string
  goals: string
  onboarded: boolean
  updatedAt: number
}

export function parseProfile(row: ProfileRow | null): Profile | null {
  if (!row) return null
  let skills: string[] = []
  try {
    const parsed = JSON.parse(row.skills ?? '[]')
    if (Array.isArray(parsed)) skills = parsed.filter((s): s is string => typeof s === 'string')
  } catch {
    skills = []
  }
  return {
    education: row.education ?? '',
    experience: row.experience ?? '',
    targetRole: row.target_role ?? '',
    skills,
    hoursPerWeek: row.hours_per_week ?? 0,
    timeline: row.timeline ?? '',
    goals: row.goals ?? '',
    onboarded: row.onboarded === 1,
    updatedAt: row.updated_at,
  }
}

export async function getProfile(db: D1Database, userId: string): Promise<Profile | null> {
  const row = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').bind(userId).first<ProfileRow>()
  return parseProfile(row)
}

export function profilePromptContext(profile: Profile | null): string {
  if (!profile) return 'No profile on file.'
  return [
    `Education: ${profile.education || 'not specified'}`,
    `Experience level: ${profile.experience || 'not specified'}`,
    `Target career: ${profile.targetRole || 'not specified'}`,
    `Current skills: ${profile.skills.length ? profile.skills.join(', ') : 'none listed'}`,
    `Study time available: ${profile.hoursPerWeek ? `${profile.hoursPerWeek} hours/week` : 'not specified'}`,
    `Desired timeline: ${profile.timeline || 'not specified'}`,
    `Career goals: ${profile.goals || 'not specified'}`,
  ].join('\n')
}
