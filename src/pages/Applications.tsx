import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  Briefcase,
  Building2,
  Check,
  ClipboardCheck,
  Copy,
  ExternalLink,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { AiDisclaimer, PageHeader } from '../components/AppShell'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  ProgressBar,
  Segmented,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from '../components/ui'
import { useAuth } from '../lib/auth'
import { api, errorMessage } from '../lib/api'
import type {
  ApplicationStatus,
  ApplyKit,
  DiscoveredJob,
  JobApplication,
  JobFeedStatus,
  JobLinkSource,
} from '../lib/types'
import { cn, formatDate, relativeTime } from '../lib/utils'

type Tone = 'neutral' | 'gold' | 'sky' | 'success' | 'warn' | 'danger'

const STATUS_META: Record<ApplicationStatus, { label: string; tone: Tone }> = {
  tracked: { label: 'Saved', tone: 'neutral' },
  drafted: { label: 'Awaiting review', tone: 'gold' },
  approved: { label: 'Approved', tone: 'sky' },
  applied: { label: 'Applied', tone: 'success' },
  interview: { label: 'Interview', tone: 'success' },
  offer: { label: 'Offer', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  withdrawn: { label: 'Withdrawn', tone: 'warn' },
  archived: { label: 'Archived', tone: 'neutral' },
}

/** Mirrors the worker's transition table so the menu only offers legal moves. */
const NEXT_STATUS: Record<ApplicationStatus, ApplicationStatus[]> = {
  tracked: ['archived', 'withdrawn'],
  drafted: ['tracked', 'archived', 'withdrawn'],
  approved: ['applied', 'drafted', 'archived', 'withdrawn'],
  applied: ['interview', 'offer', 'rejected', 'withdrawn', 'archived'],
  interview: ['offer', 'rejected', 'withdrawn', 'archived'],
  offer: ['withdrawn', 'archived'],
  rejected: ['archived'],
  withdrawn: ['archived'],
  archived: ['tracked'],
}

const SOURCE_TONE: Record<string, Tone> = {
  linkedin: 'sky',
  ycombinator: 'gold',
  remotive: 'neutral',
  arbeitnow: 'neutral',
  jobicy: 'neutral',
  himalayas: 'neutral',
  manual: 'neutral',
}

function ExternalButton({
  href,
  children,
  variant = 'secondary',
}: {
  href: string
  children: ReactNode
  variant?: 'secondary' | 'primary'
}) {
  const classes = cn(
    'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-[13px] font-semibold transition',
    variant === 'primary'
      ? 'border-transparent bg-ink text-ivory hover:bg-ink-deep'
      : 'border-ink/15 bg-card text-ink hover:border-ink/35',
    !href && 'pointer-events-none opacity-45',
  )
  if (!href) {
    return (
      <span className={classes} aria-disabled="true">
        {children}
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    )
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
      {children}
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
    </a>
  )
}

function ToneBar({ value }: { value: number }) {
  return <ProgressBar value={value} tone={value >= 70 ? 'success' : value >= 45 ? 'gold' : 'sky'} />
}

export default function Applications() {
  const toast = useToast()
  const { profile, health } = useAuth()

  const [tab, setTab] = useState<'discover' | 'tracker'>('discover')
  const [role, setRole] = useState(profile?.targetRole ?? '')
  const [location, setLocation] = useState('')
  const [keywords, setKeywords] = useState('')
  const [remoteOnly, setRemoteOnly] = useState(false)
  const [includeInternships, setIncludeInternships] = useState(false)

  const [discovering, setDiscovering] = useState(false)
  const [discoverError, setDiscoverError] = useState<string | null>(null)
  const [jobs, setJobs] = useState<DiscoveredJob[]>([])
  const [links, setLinks] = useState<JobLinkSource[]>([])
  const [feedStatus, setFeedStatus] = useState<JobFeedStatus[]>([])
  const [discoverNote, setDiscoverNote] = useState('')
  const [hasSearched, setHasSearched] = useState(false)

  const [applications, setApplications] = useState<JobApplication[]>([])
  const [loadingApps, setLoadingApps] = useState(true)
  const [trackingId, setTrackingId] = useState<string | null>(null)

  const [manualOpen, setManualOpen] = useState(false)
  const [manual, setManual] = useState({ title: '', company: '', url: '', location: '', description: '' })

  const [modalOpen, setModalOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<JobApplication | null>(null)
  const [kit, setKit] = useState<ApplyKit | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [resumeDraft, setResumeDraft] = useState('')
  const [coverDraft, setCoverDraft] = useState('')
  const [busy, setBusy] = useState<'generate' | 'approve' | 'apply' | 'delete' | null>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)

  useEffect(() => {
    if (!role && profile?.targetRole) setRole(profile.targetRole)
  }, [profile?.targetRole, role])

  useEffect(() => {
    let alive = true
    api
      .listApplications()
      .then((data) => {
        if (alive) setApplications(data.applications)
      })
      .catch(() => {
        /* the tracker is still usable once the list loads on retry */
      })
      .finally(() => {
        if (alive) setLoadingApps(false)
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    let alive = true
    api
      .jobSources(profile?.targetRole ?? '', '')
      .then((data) => {
        if (alive) setLinks(data.links)
      })
      .catch(() => {
        /* links are also returned by discovery */
      })
    return () => {
      alive = false
    }
  }, [profile?.targetRole])

  const stats = useMemo(() => {
    const review = applications.filter((app) => app.status === 'drafted' || (app.status === 'tracked' && !app.draft)).length
    const applied = applications.filter((app) => ['applied', 'interview', 'offer', 'rejected'].includes(app.status)).length
    const interviews = applications.filter((app) => ['interview', 'offer'].includes(app.status)).length
    return { tracked: applications.length, review, applied, interviews }
  }, [applications])

  async function runDiscovery() {
    setDiscoverError(null)
    if (!role.trim()) {
      setDiscoverError('Add the role you are targeting (for example “Frontend Developer”) before searching.')
      return
    }
    setDiscovering(true)
    try {
      const data = await api.discoverJobs({ role, location, keywords, remoteOnly, includeInternships })
      setJobs(data.jobs)
      setLinks(data.links)
      setFeedStatus(data.feedStatus)
      setDiscoverNote(data.note)
      setHasSearched(true)
    } catch (caught) {
      setDiscoverError(errorMessage(caught))
    } finally {
      setDiscovering(false)
    }
  }

  function jobKey(job: { source: string; externalId: string }) {
    return `${job.source}:${job.externalId}`
  }

  async function track(job: Partial<DiscoveredJob> & { title: string; company: string }) {
    setTrackingId(jobKey({ source: job.source ?? 'manual', externalId: job.externalId ?? job.title }))
    try {
      const { application } = await api.trackJob(job)
      setApplications((current) => [application, ...current])
      toast('Saved to your tracker. Generate the tailored documents when you are ready.', 'success')
      setTab('tracker')
    } catch (caught) {
      toast(errorMessage(caught), 'error')
    } finally {
      setTrackingId(null)
    }
  }

  async function openReview(id: string) {
    setSelectedId(id)
    setModalOpen(true)
    setDetail(null)
    setKit(null)
    setDetailLoading(true)
    try {
      const data = await api.getApplication(id)
      setDetail(data.application)
      setResumeDraft(data.application.draft?.resumeText ?? '')
      setCoverDraft(data.application.draft?.coverLetter ?? '')
      if (data.application.draft?.approved) {
        const applyKit = await api.applicationKit(id).catch(() => null)
        setKit(applyKit)
      }
    } catch (caught) {
      toast(errorMessage(caught), 'error')
      setModalOpen(false)
    } finally {
      setDetailLoading(false)
    }
  }

  function closeReview() {
    setModalOpen(false)
    setSelectedId(null)
    setDetail(null)
    setKit(null)
    setResumeDraft('')
    setCoverDraft('')
  }

  function mergeApplication(application: JobApplication) {
    setDetail(application)
    setApplications((current) => current.map((item) => (item.id === application.id ? application : item)))
  }

  async function generate() {
    if (!selectedId) return
    setBusy('generate')
    try {
      const { application } = await api.draftApplication(selectedId)
      mergeApplication(application)
      setResumeDraft(application.draft?.resumeText ?? '')
      setCoverDraft(application.draft?.coverLetter ?? '')
      toast('Tailored resume and cover letter ready. Review every line before approving.', 'success')
    } catch (caught) {
      toast(errorMessage(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function approve() {
    if (!selectedId) return
    setBusy('approve')
    try {
      const { application } = await api.approveApplication(selectedId, {
        resumeText: resumeDraft,
        coverLetter: coverDraft,
      })
      mergeApplication(application)
      const applyKit = await api.applicationKit(selectedId).catch(() => null)
      setKit(applyKit)
      toast('Approved. Your apply kit is ready — copy the fields on the original site.', 'success')
    } catch (caught) {
      toast(errorMessage(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function markApplied() {
    if (!selectedId) return
    setBusy('apply')
    try {
      const { application } = await api.updateApplication(selectedId, { status: 'applied' })
      mergeApplication(application)
      toast('Marked as applied. This role is now locked against duplicate applications.', 'success')
    } catch (caught) {
      toast(errorMessage(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function changeStatus(application: JobApplication, status: ApplicationStatus) {
    try {
      const result = await api.updateApplication(application.id, { status })
      mergeApplication(result.application)
      toast(`Moved to ${STATUS_META[status].label.toLowerCase()}.`, 'success')
    } catch (caught) {
      toast(errorMessage(caught), 'error')
    }
  }

  async function remove(id: string) {
    setBusy('delete')
    try {
      await api.deleteApplication(id)
      setApplications((current) => current.filter((item) => item.id !== id))
      setPendingDelete(null)
      if (selectedId === id) closeReview()
      toast('Application removed from your tracker.', 'success')
    } catch (caught) {
      toast(errorMessage(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast(`${label} copied.`, 'success')
    } catch {
      try {
        const element = document.createElement('textarea')
        element.value = value
        document.body.appendChild(element)
        element.select()
        document.execCommand('copy')
        element.remove()
        toast(`${label} copied.`, 'success')
      } catch {
        toast('Copy was blocked by your browser. Select the text and copy it manually.', 'error')
      }
    }
  }

  const status = detail ? STATUS_META[detail.status] : null
  const canApprove = Boolean(detail?.draft) && !detail?.draft?.approved
  const hasApplied = detail ? ['applied', 'interview', 'offer'].includes(detail.status) : false

  async function submitManual() {
    if (!manual.title.trim() || !manual.company.trim()) {
      toast('A manual job needs a title and a company.', 'error')
      return
    }
    await track({
      title: manual.title,
      company: manual.company,
      url: manual.url,
      location: manual.location,
      description: manual.description,
      source: 'manual',
      sourceLabel: 'Added manually',
      remote: /remote/i.test(`${manual.location} ${manual.description}`),
    })
    setManual({ title: '', company: '', url: '', location: '', description: '' })
    setManualOpen(false)
  }

  return (
    <div>
      <PageHeader
        eyebrow="Application studio"
        title="Find the right roles. Apply deliberately."
        description="Discover real openings, match them to your resume, generate a tailored resume and cover letter, approve them yourself, then track every application to the offer."
        action={
          <Button variant="gold" onClick={() => setTab('tracker')}>
            <Briefcase className="h-4 w-4" aria-hidden="true" />
            My tracker ({applications.length})
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Tracked', value: stats.tracked, icon: Briefcase },
          { label: 'Needs review', value: stats.review, icon: ClipboardCheck },
          { label: 'Applied', value: stats.applied, icon: Send },
          { label: 'Interviews', value: stats.interviews, icon: Check },
        ].map((item) => (
          <Card key={item.label} className="p-4">
            <div className="flex items-center gap-2 text-muted">
              <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em]">{item.label}</p>
            </div>
            <p className="mt-2 font-display text-2xl text-ink">{item.value}</p>
          </Card>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          options={[
            { value: 'discover', label: 'Discover' },
            { value: 'tracker', label: `Tracker${applications.length ? ` · ${applications.length}` : ''}` },
          ]}
          value={tab}
          onChange={setTab}
        />
        {health && !health.aiConfigured && (
          <p className="text-[11.5px] text-amber-800">Add an OpenRouter key to generate tailored documents.</p>
        )}
      </div>

      {tab === 'discover' && (
        <div className="grid gap-4 lg:grid-cols-[0.82fr_1.18fr]">
          <div className="space-y-4">
            <Card className="p-6">
              <h2 className="text-[14px] font-semibold text-ink">What are you looking for?</h2>
              <div className="mt-4 space-y-3.5">
                <Field label="Role or job title" htmlFor="discover-role" hint="Your profile role is filled in automatically.">
                  <Input
                    id="discover-role"
                    value={role}
                    onChange={(event) => setRole(event.target.value)}
                    placeholder="Frontend Developer"
                    autoComplete="off"
                  />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Location" htmlFor="discover-location">
                    <Input
                      id="discover-location"
                      value={location}
                      onChange={(event) => setLocation(event.target.value)}
                      placeholder="India / Berlin / blank"
                    />
                  </Field>
                  <Field label="Extra keywords" htmlFor="discover-keywords">
                    <Input
                      id="discover-keywords"
                      value={keywords}
                      onChange={(event) => setKeywords(event.target.value)}
                      placeholder="React, SQL"
                    />
                  </Field>
                </div>

                <div className="space-y-2 rounded-xl border border-ink/[0.07] bg-ivory/60 p-3">
                  <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px] font-medium text-ink-soft">
                    <input
                      type="checkbox"
                      checked={remoteOnly}
                      onChange={(event) => setRemoteOnly(event.target.checked)}
                      className="h-3.5 w-3.5 accent-[#B08F4C]"
                    />
                    Remote roles only
                  </label>
                  <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px] font-medium text-ink-soft">
                    <input
                      type="checkbox"
                      checked={includeInternships}
                      onChange={(event) => setIncludeInternships(event.target.checked)}
                      className="h-3.5 w-3.5 accent-[#B08F4C]"
                    />
                    Include internships
                  </label>
                </div>

                {discoverError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-700" role="alert">
                    {discoverError}
                  </div>
                )}

                <Button className="w-full" onClick={runDiscovery} loading={discovering}>
                  {!discovering && <Search className="h-4 w-4" aria-hidden="true" />}
                  {discovering ? 'Searching job boards…' : 'Discover matching jobs'}
                </Button>

                <p className="text-[11px] leading-relaxed text-muted">
                  Discovery reads official public job-board APIs. Every result is a real posting that links back to its source.
                </p>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13.5px] font-semibold text-ink">Search on the platforms</h2>
                <ShieldCheck className="h-4 w-4 text-gold-deep" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                LinkedIn and Y Combinator do not offer a public job-search API. These open their official sites in a new tab —
                you apply there, on their terms.
              </p>
              <div className="mt-3 space-y-2">
                {links.map((source) => (
                  <a
                    key={source.id}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start justify-between gap-3 rounded-xl border border-ink/[0.08] bg-ivory/50 px-3.5 py-2.5 transition hover:border-ink/20 hover:bg-white"
                  >
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-semibold text-ink">{source.label}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-muted">{source.description}</span>
                    </span>
                    <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-muted transition group-hover:text-ink" aria-hidden="true" />
                  </a>
                ))}
                {links.length === 0 && <Skeleton className="h-16 w-full" />}
              </div>
            </Card>

            <Card className="p-5">
              <button
                type="button"
                onClick={() => setManualOpen((value) => !value)}
                className="flex w-full items-center justify-between text-left"
                aria-expanded={manualOpen}
              >
                <span className="text-[13.5px] font-semibold text-ink">Add a posting you found</span>
                <span className="text-[12px] font-semibold text-gold-deep">{manualOpen ? 'Close' : 'Add'}</span>
              </button>
              {manualOpen && (
                <div className="mt-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Job title" htmlFor="manual-title">
                      <Input
                        id="manual-title"
                        value={manual.title}
                        onChange={(event) => setManual({ ...manual, title: event.target.value })}
                        placeholder="Junior Data Analyst"
                      />
                    </Field>
                    <Field label="Company" htmlFor="manual-company">
                      <Input
                        id="manual-company"
                        value={manual.company}
                        onChange={(event) => setManual({ ...manual, company: event.target.value })}
                        placeholder="Acme"
                      />
                    </Field>
                  </div>
                  <Field label="Posting link" htmlFor="manual-url" hint="Optional. LinkedIn and YC links are recognised and labelled automatically.">
                    <Input
                      id="manual-url"
                      value={manual.url}
                      onChange={(event) => setManual({ ...manual, url: event.target.value })}
                      placeholder="https://…"
                    />
                  </Field>
                  <Field label="Location" htmlFor="manual-location">
                    <Input
                      id="manual-location"
                      value={manual.location}
                      onChange={(event) => setManual({ ...manual, location: event.target.value })}
                      placeholder="Remote / Bengaluru"
                    />
                  </Field>
                  <Field label="Job description" htmlFor="manual-description" hint="Paste the posting so matching is accurate.">
                    <Textarea
                      id="manual-description"
                      className="min-h-[110px] text-[12.5px]"
                      value={manual.description}
                      onChange={(event) => setManual({ ...manual, description: event.target.value })}
                      placeholder="Responsibilities, requirements, tech stack…"
                    />
                  </Field>
                  <Button className="w-full" variant="secondary" onClick={submitManual} loading={Boolean(trackingId)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Save to tracker
                  </Button>
                </div>
              )}
            </Card>
          </div>

          <div className="space-y-3">
            {discovering && (
              <Card className="p-6">
                <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                  <Sparkles className="h-4 w-4 animate-pulse text-gold-deep" aria-hidden="true" />
                  Searching live job boards
                </p>
                <div className="mt-4 space-y-3">
                  {[0, 1, 2].map((index) => (
                    <div key={index} className="rounded-xl border border-ink/[0.06] p-4">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="mt-2 h-3 w-1/3" />
                      <Skeleton className="mt-3 h-8 w-full" />
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {!discovering && !hasSearched && (
              <Card className="p-6">
                <h2 className="text-[14px] font-semibold text-ink">How discovery works</h2>
                <ul className="mt-4 space-y-3">
                  {[
                    'Live listings from Remotive, Arbeitnow, Jobicy and Himalayas — all official, key-free APIs.',
                    'Ranked by real keyword overlap with your role, so no AI credits are spent searching.',
                    'Official LinkedIn and Y Combinator links for the platforms without a public API.',
                    'Nothing is auto-submitted: you review and approve every document before you apply.',
                  ].map((item) => (
                    <li key={item} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 rounded-xl border border-sky/60 bg-powder/40 p-3.5 text-[11.5px] leading-relaxed text-ink-soft">
                  CareerCanvas never invents listings. If a board is unavailable it says so instead of filling the gap.
                </div>
              </Card>
            )}

            {!discovering && hasSearched && (
              <>
                <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <p className="text-[12px] leading-relaxed text-muted" aria-live="polite">
                    {jobs.length} match{jobs.length === 1 ? '' : 'es'} · {discoverNote}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {feedStatus.map((feed) => (
                      <span
                        key={feed.source}
                        title={`${feed.label}: ${feed.ok ? `${feed.count} listings` : 'unavailable'}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white/70 px-2 py-0.5 text-[10.5px] font-medium text-ink-soft"
                      >
                        <span className={cn('h-1.5 w-1.5 rounded-full', feed.ok ? 'bg-emerald-500' : 'bg-amber-400')} aria-hidden="true" />
                        {feed.label}
                      </span>
                    ))}
                  </div>
                </Card>

                {jobs.length === 0 && (
                  <EmptyState
                    icon={<Search className="h-5 w-5" />}
                    title="No listings matched that search"
                    description="Try a broader role, clear the location, or use the platform links to search directly. You can always add a posting manually."
                  />
                )}

                {jobs.map((job, index) => (
                  <motion.div
                    key={jobKey(job)}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.3) }}
                  >
                    <Card className="p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={SOURCE_TONE[job.source] ?? 'neutral'}>{job.sourceLabel}</Badge>
                            {job.remote && <Badge tone="sky">Remote</Badge>}
                            {job.employmentType && <Badge tone="neutral">{job.employmentType}</Badge>}
                            {job.postedAt && <span className="text-[11px] text-muted">{relativeTime(job.postedAt)}</span>}
                          </div>
                          <h3 className="mt-2 text-[14.5px] leading-snug text-ink">{job.title}</h3>
                          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                            <span className="inline-flex items-center gap-1">
                              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                              {job.company}
                            </span>
                            {job.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                                {job.location}
                              </span>
                            )}
                            {job.salary && <span>{job.salary}</span>}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <ExternalButton href={job.applyUrl || job.url}>Open</ExternalButton>
                          <Button
                            size="sm"
                            onClick={() => track(job)}
                            loading={trackingId === jobKey(job)}
                            aria-label={`Track ${job.title} at ${job.company}`}
                          >
                            {trackingId !== jobKey(job) && <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                            Track
                          </Button>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center gap-3">
                        <div className="w-36">
                          <ToneBar value={job.keywordMatch} />
                        </div>
                        <span className="text-[11px] text-muted">{job.keywordMatch}% keyword match</span>
                      </div>

                      {job.tags.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {job.tags.slice(0, 6).map((tag) => (
                            <span key={tag} className="rounded-full border border-ink/10 bg-ivory/70 px-2 py-0.5 text-[10.5px] text-ink-soft">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </Card>
                  </motion.div>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'tracker' && (
        <div className="space-y-3">
          {loadingApps && (
            <Card className="p-6">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="mt-3 h-16 w-full" />
            </Card>
          )}

          {!loadingApps && applications.length === 0 && (
            <EmptyState
              icon={<Briefcase className="h-5 w-5" />}
              title="Your application tracker is empty"
              description="Discover a role or paste a posting you found, then tailor your resume and cover letter for it. Everything you save lands here."
              action={
                <Button onClick={() => setTab('discover')}>
                  <Search className="h-4 w-4" aria-hidden="true" />
                  Find jobs
                </Button>
              }
            />
          )}

          {applications.map((application) => {
            const meta = STATUS_META[application.status]
            return (
              <Card key={application.id} className="p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <Badge tone="neutral">{application.sourceLabel}</Badge>
                      {application.draft && (
                        <Badge tone={application.draft.approved ? 'success' : 'gold'}>
                          {application.draft.approved ? 'Documents approved' : 'Documents awaiting review'}
                        </Badge>
                      )}
                    </div>
                    <h3 className="mt-2 text-[14.5px] leading-snug text-ink">{application.title}</h3>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {application.company}
                      </span>
                      {application.location && <span>{application.location}</span>}
                      {application.matchScore > 0 && <span>{application.matchScore}% match</span>}
                      <span>Updated {relativeTime(application.updatedAt)}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={application.status}
                      onChange={(event) => changeStatus(application, event.target.value as ApplicationStatus)}
                      className="h-9 w-auto min-w-[138px] py-1 text-[12px]"
                      aria-label={`Status for ${application.title}`}
                    >
                      <option value={application.status}>{meta.label}</option>
                      {NEXT_STATUS[application.status].map((next) => (
                        <option key={next} value={next}>
                          Move to {STATUS_META[next].label}
                        </option>
                      ))}
                    </Select>
                    <Button size="sm" variant="secondary" onClick={() => openReview(application.id)}>
                      Review
                    </Button>
                    {application.applyUrl || application.url ? (
                      <ExternalButton href={application.applyUrl || application.url}>Posting</ExternalButton>
                    ) : null}
                    {pendingDelete === application.id ? (
                      <>
                        <Button size="sm" variant="ghost" onClick={() => setPendingDelete(null)}>
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          className="bg-rose-600 hover:bg-rose-700"
                          loading={busy === 'delete'}
                          onClick={() => remove(application.id)}
                        >
                          Delete
                        </Button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingDelete(application.id)}
                        className="rounded-lg p-2 text-muted transition hover:bg-ink/5 hover:text-rose-600"
                        aria-label={`Delete ${application.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            )
          })}

          {applications.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <div>
                <AiDisclaimer className="text-amber-900/80" />
                <p className="mt-1 text-[11px] text-amber-900/70">
                  Applications are submitted on the employer’s own site. CareerCanvas never submits for you and blocks a second
                  application to the same role.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={closeReview}
        size="lg"
        title={detail?.title ?? 'Application'}
        description={detail ? `${detail.company}${detail.location ? ` · ${detail.location}` : ''}` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={closeReview}>
              Close
            </Button>
            {detail && !detail.draft && (
              <Button variant="gold" onClick={generate} loading={busy === 'generate'}>
                {busy !== 'generate' && <Sparkles className="h-4 w-4" aria-hidden="true" />}
                Generate documents
              </Button>
            )}
            {detail?.draft && !detail.draft.approved && (
              <>
                <Button variant="secondary" onClick={generate} loading={busy === 'generate'}>
                  {busy !== 'generate' && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                  Regenerate
                </Button>
                <Button variant="gold" onClick={approve} loading={busy === 'approve'} disabled={!canApprove}>
                  {busy !== 'approve' && <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                  Approve documents
                </Button>
              </>
            )}
            {detail?.draft?.approved && !hasApplied && (
              <Button onClick={markApplied} loading={busy === 'apply'}>
                {busy !== 'apply' && <Send className="h-4 w-4" aria-hidden="true" />}
                Mark as applied
              </Button>
            )}
          </>
        }
      >
        {detailLoading && (
          <div className="space-y-3">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        )}

        {!detailLoading && detail && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              {status && <Badge tone={status.tone}>{status.label}</Badge>}
              <Badge tone="neutral">{detail.sourceLabel}</Badge>
              {detail.draft && <Badge tone="sky">{detail.draft.matchScore}% AI match</Badge>}
              {detail.appliedAt && <span className="text-[11px] text-muted">Applied {formatDate(detail.appliedAt)}</span>}
            </div>

            {!detail.draft && (
              <div className="rounded-xl border border-ink/[0.08] bg-ivory/60 p-4">
                <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                  <Sparkles className="h-4 w-4 text-gold-deep" aria-hidden="true" />
                  Nothing generated yet
                </p>
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                  CareerCanvas will tailor your resume and write a cover letter for this specific role, using only what is in your
                  resume. You then review and edit every line before approving.
                </p>
                {detail.description && (
                  <p className="mt-3 line-clamp-4 whitespace-pre-line rounded-lg bg-white/70 p-3 text-[11.5px] leading-relaxed text-ink-soft">
                    {detail.description.slice(0, 420)}
                    {detail.description.length > 420 ? '…' : ''}
                  </p>
                )}
              </div>
            )}

            {detail.draft && (
              <>
                <div className="rounded-xl border border-ink/[0.08] bg-ivory/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[12.5px] font-semibold text-ink">Fit summary</p>
                    <span className="text-[11px] text-muted">{detail.draft.matchScore}% estimated match</span>
                  </div>
                  <div className="mt-2">
                    <ToneBar value={detail.draft.matchScore} />
                  </div>
                  <p className="mt-2.5 text-[12px] leading-relaxed text-ink-soft">{detail.draft.matchSummary}</p>

                  {detail.draft.strengths.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {detail.draft.strengths.map((strength) => (
                        <span key={strength} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-medium text-emerald-800">
                          {strength}
                        </span>
                      ))}
                    </div>
                  )}
                  {detail.draft.gaps.length > 0 && (
                    <ul className="mt-3 space-y-1">
                      {detail.draft.gaps.map((gap) => (
                        <li key={gap} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-amber-800">
                          <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                          {gap}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="tailored-resume" className="text-[12.5px] font-semibold text-ink">
                      Tailored resume
                    </label>
                    <button
                      type="button"
                      onClick={() => copy(resumeDraft, 'Resume')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-deep hover:text-ink"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy
                    </button>
                  </div>
                  <Textarea
                    id="tailored-resume"
                    className="min-h-[190px] font-mono text-[11.5px] leading-relaxed"
                    value={resumeDraft}
                    onChange={(event) => setResumeDraft(event.target.value)}
                    readOnly={detail.draft.approved}
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="cover-letter" className="text-[12.5px] font-semibold text-ink">
                      Cover letter
                    </label>
                    <button
                      type="button"
                      onClick={() => copy(coverDraft, 'Cover letter')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-deep hover:text-ink"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy
                    </button>
                  </div>
                  <Textarea
                    id="cover-letter"
                    className="min-h-[150px] text-[12px] leading-relaxed"
                    value={coverDraft}
                    onChange={(event) => setCoverDraft(event.target.value)}
                    readOnly={detail.draft.approved}
                  />
                </div>

                {!detail.draft.approved && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5">
                    <p className="text-[11.5px] font-semibold text-amber-900">Review before approving</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-amber-900/80">
                      Delete anything the AI overstated. Approving locks this copy and unlocks the apply kit.
                    </p>
                  </div>
                )}
              </>
            )}

            {detail.draft?.approved && kit && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <p className="flex items-center gap-2 text-[12.5px] font-semibold text-emerald-900">
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  Guided apply kit
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-emerald-900/80">
                  {kit.sourceLabel} has no public application API, so you apply on their site. Copy each field, then submit there.
                </p>

                <div className="mt-3 space-y-2">
                  {kit.fields.map((field) => (
                    <div key={field.key} className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200/70 bg-white/80 px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{field.label}</p>
                        <p className="mt-0.5 break-words text-[12px] leading-snug text-ink">{field.value}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copy(field.value, field.label)}
                        className="shrink-0 rounded-md p-1.5 text-emerald-700 transition hover:bg-emerald-100"
                        aria-label={`Copy ${field.label}`}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <ul className="mt-3 space-y-1.5">
                  {kit.checklist.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-emerald-900/85">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>

                <div className="mt-3 flex flex-wrap gap-2">
                  <ExternalButton href={kit.applyUrl} variant="primary">
                    Open application page
                  </ExternalButton>
                  {!hasApplied && (
                    <Button size="sm" variant="secondary" onClick={markApplied} loading={busy === 'apply'}>
                      Mark as applied
                    </Button>
                  )}
                </div>
              </div>
            )}

            {detail.notes && <p className="text-[11.5px] text-muted">Note: {detail.notes}</p>}

            <p className="text-[10.5px] leading-relaxed text-muted">
              CareerCanvas never submits applications for you and never fabricates experience. Everything above is derived from
              your own resume and profile.
            </p>
          </div>
        )}
      </Modal>
    </div>
  )
}
