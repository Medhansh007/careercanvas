/**
 * Job discovery plumbing.
 *
 * Only sources with an official, public, key-free feed are fetched. LinkedIn and
 * Y Combinator do not publish a job-search API, so they are offered as links to
 * their official sites (the user applies there) — we never scrape them, never
 * guess listings and never submit on the user's behalf.
 */

export type JobSourceId =
  | 'linkedin'
  | 'ycombinator'
  | 'remotive'
  | 'arbeitnow'
  | 'jobicy'
  | 'himalayas'

export type DiscoveredJob = {
  source: JobSourceId
  sourceLabel: string
  externalId: string
  title: string
  company: string
  location: string
  remote: boolean
  employmentType: string
  salary: string
  postedAt: number | null
  url: string
  applyUrl: string
  description: string
  tags: string[]
  keywordMatch: number
}

export type FeedStatus = {
  source: JobSourceId
  label: string
  ok: boolean
  count: number
  cached: boolean
}

export type LinkSource = {
  id: 'linkedin' | 'ycombinator'
  label: string
  description: string
  url: string
}

export type FeedSourceInfo = {
  id: JobSourceId
  label: string
  site: string
  note: string
}

export const FEED_SOURCES: FeedSourceInfo[] = [
  { id: 'remotive', label: 'Remotive', site: 'https://remotive.com', note: 'Official public API. Apply on the original posting.' },
  { id: 'arbeitnow', label: 'Arbeitnow', site: 'https://www.arbeitnow.com', note: 'Official public API. Strong for EU remote roles.' },
  { id: 'jobicy', label: 'Jobicy', site: 'https://jobicy.com', note: 'Official public API. Remote-first roles.' },
  { id: 'himalayas', label: 'Himalayas', site: 'https://himalayas.app', note: 'Official public API. Worldwide remote roles.' },
]

const FEED_LABELS: Record<string, string> = {
  remotive: 'Remotive',
  arbeitnow: 'Arbeitnow',
  jobicy: 'Jobicy',
  himalayas: 'Himalayas',
  linkedin: 'LinkedIn Jobs',
  ycombinator: 'Y Combinator',
  manual: 'Added manually',
}

export function sourceLabel(source: string): string {
  return FEED_LABELS[source] ?? 'Job board'
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/\+/g, '-plus')
    .replace(/#/g, '-sharp')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
}

/** The official LinkedIn and Y Combinator sites. No API, no scraping. */
export function buildLinkSources(): LinkSource[] {
  return [
    {
      id: 'linkedin',
      label: 'LinkedIn',
      description: 'Official LinkedIn site — search jobs and apply there.',
      url: 'https://www.linkedin.com/',
    },
    {
      id: 'ycombinator',
      label: 'Y Combinator',
      description: 'Official Y Combinator site — explore YC companies and their openings.',
      url: 'https://www.ycombinator.com/',
    },
  ]
}

const ENTITY_MAP: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  bull: '•',
}

export function stripHtml(input: string): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, code: string) => {
      if (code.startsWith('#')) {
        const isHex = code[1] === 'x' || code[1] === 'X'
        const point = Number.parseInt(isHex ? code.slice(2) : code.slice(1), isHex ? 16 : 10)
        if (Number.isFinite(point) && point > 0 && point < 0x10ffff) {
          try {
            return String.fromCodePoint(point)
          } catch {
            return ' '
          }
        }
        return ' '
      }
      return ENTITY_MAP[code.toLowerCase()] ?? match
    })
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const STOPWORDS = new Set([
  'a','an','the','and','or','for','of','to','in','at','with','on','as','by','from','is','are','be','this','that',
  'you','your','our','we','they','will','role','job','jobs','work','working','team','teams','company','candidate',
  'experience','experienced','years','year','plus','must','have','has','using','use','build','building','help',
  'senior','junior','lead','staff','principal','head','remote','hybrid','onsite','full','time','part','level',
  'intern','internship','internships','graduate','entry','new','all','any','other','including','etc',
])

export function tokenize(input: string): string[] {
  const seen = new Set<string>()
  for (const raw of input.toLowerCase().split(/[^a-z0-9+#.]+/)) {
    const token = raw.replace(/^\.+|\.+$/g, '')
    if (token.length < 2) continue
    if (STOPWORDS.has(token)) continue
    seen.add(token)
  }
  return Array.from(seen)
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Deterministic keyword overlap, so discovery costs zero AI credits. It is
 * labelled as a keyword match in the UI, not a hiring verdict.
 */
export function keywordMatch(
  job: { title: string; tags: string[]; description: string },
  roleTokens: string[],
): number {
  if (roleTokens.length === 0) return 0
  const title = job.title.toLowerCase()
  const tags = job.tags.join(' ').toLowerCase()
  const description = job.description.toLowerCase()

  let titleHits = 0
  let tagHits = 0
  let descHits = 0
  for (const token of roleTokens) {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(token)}([^a-z0-9]|$)`)
    if (pattern.test(title)) titleHits += 1
    if (pattern.test(tags)) tagHits += 1
    if (pattern.test(description)) descHits += 1
  }

  // Per token the strongest evidence is title (3) + tags (2) + description (1),
  // so the denominator must cover all three. Dividing by only 3 per token made
  // a title-only match read as 100%, which overstates fit.
  const perTokenWeight = 6
  const raw =
    (titleHits * 3 + Math.min(tagHits, roleTokens.length) * 2 + Math.min(descHits, roleTokens.length)) /
    (roleTokens.length * perTokenWeight)
  return Math.max(0, Math.min(100, Math.round(raw * 100)))
}

export function dedupeKeyFor(job: { source: string; externalId: string }): string {
  return `${job.source.toLowerCase()}:${job.externalId.toLowerCase()}`.slice(0, 180)
}

/** Company + title fingerprint used to block duplicate applications. */
export function roleKeyFor(company: string, title: string): string {
  return `${slugify(company)}::${slugify(title)}`.slice(0, 180)
}

export function detectSourceFromUrl(url: string): JobSourceId | null {
  try {
    const host = new URL(url).host.toLowerCase()
    if (host.endsWith('linkedin.com')) return 'linkedin'
    if (host.endsWith('ycombinator.com') || host.endsWith('workatastartup.com')) return 'ycombinator'
    if (host.endsWith('remotive.com')) return 'remotive'
    if (host.endsWith('arbeitnow.com')) return 'arbeitnow'
    if (host.endsWith('jobicy.com')) return 'jobicy'
    if (host.endsWith('himalayas.app')) return 'himalayas'
    return null
  } catch {
    return null
  }
}

function asString(value: unknown, max = 200): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function asNumber(value: unknown): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN
  return Number.isFinite(n) ? n : null
}

function asStringList(value: unknown, maxItems = 12): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const item of value) {
    const text = asString(item, 60)
    if (text) out.push(text)
    if (out.length >= maxItems) break
  }
  return out
}

function parseDate(value: unknown): number | null {
  if (typeof value === 'number') return value > 1e12 ? value : value * 1000
  if (typeof value !== 'string' || !value.trim()) return null
  const raw = value.trim()
  const normalized = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(raw) ? raw : `${raw.replace(' ', 'T')}Z`
  const parsed = Date.parse(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

function money(min: number | null, max: number | null, currency: string, period: string): string {
  if (min === null && max === null) return ''
  const symbol = currency ? `${currency} ` : ''
  const unit = period ? ` / ${period}` : ''
  if (min !== null && max !== null) return `${symbol}${Math.round(min).toLocaleString('en-US')}–${Math.round(max).toLocaleString('en-US')}${unit}`
  return `${symbol}${Math.round((min ?? max) as number).toLocaleString('en-US')}${unit}`
}

async function fetchJson(url: string, timeoutMs = 9000): Promise<unknown> {
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) return null
    return (await response.json()) as unknown
  } catch {
    return null
  }
}

const CACHE_TTL_MS = 15 * 60 * 1000
const DESCRIPTION_LIMIT = 1500

/** Short-lived shared cache so one discovery run does not hammer four APIs. */
async function readCache(db: D1Database, key: string): Promise<DiscoveredJob[] | null> {
  try {
    const row = await db
      .prepare('SELECT payload, fetched_at FROM feed_cache WHERE key = ?')
      .bind(key)
      .first<{ payload: string; fetched_at: number }>()
    if (!row) return null
    if (Date.now() - row.fetched_at > CACHE_TTL_MS) return null
    const parsed = JSON.parse(row.payload) as unknown
    return Array.isArray(parsed) ? (parsed as DiscoveredJob[]) : null
  } catch {
    return null
  }
}

async function writeCache(db: D1Database, key: string, jobs: DiscoveredJob[]): Promise<void> {
  try {
    const now = Date.now()
    await db
      .prepare(
        `INSERT INTO feed_cache (key, payload, fetched_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET payload = excluded.payload, fetched_at = excluded.fetched_at`,
      )
      .bind(key, JSON.stringify(jobs), now)
      .run()
    await db.prepare('DELETE FROM feed_cache WHERE fetched_at < ?').bind(now - 24 * 60 * 60 * 1000).run()
  } catch {
    /* cache is an optimisation only */
  }
}

function makeJob(input: {
  source: JobSourceId
  externalId: string
  title: string
  company: string
  location?: string
  remote?: boolean
  employmentType?: string
  salary?: string
  postedAt?: number | null
  url: string
  applyUrl?: string
  description?: string
  tags?: string[]
}): DiscoveredJob | null {
  const title = input.title?.trim()
  const company = input.company?.trim()
  const url = input.url?.trim()
  if (!title || !company || !url) return null
  if (!/^https?:\/\//i.test(url)) return null
  return {
    source: input.source,
    sourceLabel: sourceLabel(input.source),
    externalId: (input.externalId || url).slice(0, 160),
    title: title.slice(0, 140),
    company: company.slice(0, 120),
    location: (input.location ?? '').trim().slice(0, 120),
    remote: Boolean(input.remote),
    employmentType: (input.employmentType ?? '').trim().slice(0, 60),
    salary: (input.salary ?? '').trim().slice(0, 80),
    postedAt: input.postedAt ?? null,
    url,
    applyUrl: /^https?:\/\//i.test(input.applyUrl ?? '') ? (input.applyUrl as string) : url,
    description: (input.description ?? '').slice(0, DESCRIPTION_LIMIT),
    tags: (input.tags ?? []).slice(0, 12),
    keywordMatch: 0,
  }
}

async function fetchRemotive(query: string): Promise<DiscoveredJob[]> {
  const url = `https://remotive.com/api/remote-jobs?limit=50${query ? `&search=${encodeURIComponent(query)}` : ''}`
  const payload = (await fetchJson(url)) as { jobs?: unknown } | null
  if (!payload || !Array.isArray(payload.jobs)) return []

  const jobs: DiscoveredJob[] = []
  for (const entry of payload.jobs.slice(0, 50)) {
    if (!entry || typeof entry !== 'object') continue
    const item = entry as Record<string, unknown>
    const job = makeJob({
      source: 'remotive',
      externalId: asString(item.id, 40) || asString(item.url, 160),
      title: asString(item.title, 140),
      company: asString(item.company_name, 120),
      location: asString(item.candidate_required_location, 120) || 'Remote',
      remote: true,
      employmentType: asString(item.job_type, 60).replace(/_/g, ' '),
      salary: asString(item.salary, 80),
      postedAt: parseDate(item.publication_date),
      url: asString(item.url, 500),
      description: stripHtml(asString(item.description, 8000)).slice(0, DESCRIPTION_LIMIT),
      tags: asStringList(item.tags),
    })
    if (job) jobs.push(job)
  }
  return jobs
}

async function fetchArbeitnow(): Promise<DiscoveredJob[]> {
  const payload = (await fetchJson('https://www.arbeitnow.com/api/job-board-api')) as { data?: unknown } | null
  if (!payload || !Array.isArray(payload.data)) return []

  const jobs: DiscoveredJob[] = []
  for (const entry of payload.data.slice(0, 60)) {
    if (!entry || typeof entry !== 'object') continue
    const item = entry as Record<string, unknown>
    const job = makeJob({
      source: 'arbeitnow',
      externalId: asString(item.slug, 160),
      title: asString(item.title, 140),
      company: asString(item.company_name, 120),
      location: asString(item.location, 120),
      remote: item.remote === true,
      employmentType: asStringList(item.job_types, 3).join(', '),
      postedAt: parseDate(item.created_at),
      url: asString(item.url, 500),
      description: stripHtml(asString(item.description, 8000)).slice(0, DESCRIPTION_LIMIT),
      tags: asStringList(item.tags),
    })
    if (job) jobs.push(job)
  }
  return jobs
}

async function fetchJobicy(tag: string): Promise<DiscoveredJob[]> {
  const url = `https://jobicy.com/api/v2/remote-jobs?count=50${tag ? `&tag=${encodeURIComponent(tag)}` : ''}`
  const payload = (await fetchJson(url)) as { jobs?: unknown } | null
  if (!payload || !Array.isArray(payload.jobs)) return []

  const jobs: DiscoveredJob[] = []
  for (const entry of payload.jobs.slice(0, 50)) {
    if (!entry || typeof entry !== 'object') continue
    const item = entry as Record<string, unknown>
    const job = makeJob({
      source: 'jobicy',
      externalId: asString(item.id, 40) || asString(item.jobSlug, 160),
      title: asString(item.jobTitle, 140),
      company: asString(item.companyName, 120),
      location: asString(item.jobGeo, 120) || 'Remote',
      remote: true,
      employmentType: asString(item.jobType, 60),
      salary: money(asNumber(item.annualSalaryMin), asNumber(item.annualSalaryMax), asString(item.salaryCurrency, 8), 'year'),
      postedAt: parseDate(item.pubDate),
      url: asString(item.url, 500),
      description: stripHtml(asString(item.jobDescription ?? item.jobExcerpt, 8000)).slice(0, DESCRIPTION_LIMIT),
      tags: [asString(item.jobIndustry, 60), asString(item.jobLevel, 40)].filter(Boolean),
    })
    if (job) jobs.push(job)
  }
  return jobs
}

async function fetchHimalayas(): Promise<DiscoveredJob[]> {
  const payload = (await fetchJson('https://himalayas.app/jobs/api?limit=50')) as { jobs?: unknown } | null
  if (!payload || !Array.isArray(payload.jobs)) return []

  const jobs: DiscoveredJob[] = []
  for (const entry of payload.jobs.slice(0, 50)) {
    if (!entry || typeof entry !== 'object') continue
    const item = entry as Record<string, unknown>
    const guid = asString(item.guid, 160)
    const applicationLink = asString(item.applicationLink, 500)
    const job = makeJob({
      source: 'himalayas',
      externalId: guid || applicationLink,
      title: asString(item.title, 140),
      company: asString(item.companyName, 120),
      location: asStringList(item.locationRestrictions, 3).join(', ') || 'Remote',
      remote: true,
      employmentType: asString(item.employmentType, 60),
      salary: money(asNumber(item.minSalary), asNumber(item.maxSalary), asString(item.currency, 8), asString(item.salaryPeriod, 12)),
      postedAt: parseDate(item.pubDate),
      url: applicationLink || (guid ? `https://himalayas.app/jobs/${guid}` : ''),
      applyUrl: applicationLink,
      description: stripHtml(asString(item.description ?? item.excerpt, 8000)).slice(0, DESCRIPTION_LIMIT),
      tags: [...asStringList(item.categories, 6), ...asStringList(item.seniority, 3)],
    })
    if (job) jobs.push(job)
  }
  return jobs
}

export type DiscoverInput = {
  role: string
  keywords?: string
  location?: string
  remoteOnly?: boolean
  includeInternships?: boolean
  limit?: number
}

export type DiscoverResult = {
  jobs: DiscoveredJob[]
  links: LinkSource[]
  feedStatus: FeedStatus[]
}

/**
 * Fetches official feeds in parallel, scores them deterministically against the
 * user's role/keywords, filters by location, removes cross-source duplicates and
 * returns a ranked shortlist. Nothing here is generated: every job is a real
 * posting with its own URL.
 */
export async function discoverJobs(db: D1Database, input: DiscoverInput): Promise<DiscoverResult> {
  const role = input.role.trim().slice(0, 80)
  const keywords = (input.keywords ?? '').trim().slice(0, 200)
  const location = (input.location ?? '').trim().slice(0, 80)
  const roleTokens = tokenize(`${role} ${keywords}${input.includeInternships ? ' intern internship' : ''}`)
  const query = [role, keywords].filter(Boolean).join(' ').slice(0, 120)
  const primaryTag = tokenize(role)[0] ?? ''

  const feedStatus: FeedStatus[] = []
  const collected: DiscoveredJob[] = []

  const plans: { id: JobSourceId; label: string; cacheKey: string; load: () => Promise<DiscoveredJob[]> }[] = [
    { id: 'remotive', label: 'Remotive', cacheKey: `remotive:${slugify(query) || 'all'}`, load: () => fetchRemotive(query) },
    { id: 'arbeitnow', label: 'Arbeitnow', cacheKey: 'arbeitnow:all', load: fetchArbeitnow },
    { id: 'jobicy', label: 'Jobicy', cacheKey: `jobicy:${slugify(primaryTag) || 'all'}`, load: () => fetchJobicy(primaryTag) },
    { id: 'himalayas', label: 'Himalayas', cacheKey: 'himalayas:all', load: fetchHimalayas },
  ]

  const results = await Promise.allSettled(
    plans.map(async (plan) => {
      const cached = await readCache(db, plan.cacheKey)
      if (cached) return { id: plan.id, label: plan.label, jobs: cached, cached: true, ok: cached.length > 0 }
      const jobs = await plan.load()
      if (jobs.length > 0) await writeCache(db, plan.cacheKey, jobs)
      return { id: plan.id, label: plan.label, jobs, cached: false, ok: jobs.length > 0 }
    }),
  )

  results.forEach((result, index) => {
    const plan = plans[index]
    if (result.status === 'fulfilled') {
      collected.push(...result.value.jobs)
      feedStatus.push({
        source: plan.id,
        label: plan.label,
        ok: result.value.ok,
        count: result.value.jobs.length,
        cached: result.value.cached,
      })
    } else {
      feedStatus.push({ source: plan.id, label: plan.label, ok: false, count: 0, cached: false })
    }
  })

  const locationNeedle = location.toLowerCase()
  const seen = new Map<string, DiscoveredJob>()

  for (const job of collected) {
    if (input.remoteOnly && !job.remote) continue
    if (locationNeedle && !job.remote) {
      const haystack = `${job.location} ${job.title} ${job.description}`.toLowerCase()
      if (!haystack.includes(locationNeedle)) continue
    }

    const score = keywordMatch(job, roleTokens)
    if (roleTokens.length > 0 && score < 25) continue

    const scored: DiscoveredJob = { ...job, keywordMatch: score }
    const key = roleKeyFor(job.company, job.title)
    const existing = seen.get(key)
    if (!existing || existing.keywordMatch < scored.keywordMatch) seen.set(key, scored)
  }

  const jobs = Array.from(seen.values())
    .sort((a, b) => {
      if (b.keywordMatch !== a.keywordMatch) return b.keywordMatch - a.keywordMatch
      return (b.postedAt ?? 0) - (a.postedAt ?? 0)
    })
    .slice(0, Math.max(1, Math.min(40, input.limit ?? 24)))

  return { jobs, links: buildLinkSources(), feedStatus }
}
