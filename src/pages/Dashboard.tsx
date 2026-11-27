import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  FileSearch,
  FolderKanban,
  Loader2,
  MessagesSquare,
  Route,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react'
import { AiDisclaimer, PageHeader } from '../components/AppShell'
import { Badge, Button, Card, Counter, EmptyState, ProgressBar, ProgressRing, Skeleton } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { DashboardData } from '../lib/types'
import { cn, firstName, greeting, relativeTime, scoreTone } from '../lib/utils'

export default function Dashboard() {
  const { user, profile } = useAuth()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api
      .dashboard()
      .then((result) => {
        if (!cancelled) setData(result)
      })
      .catch((caught) => {
        if (!cancelled) setError(errorMessage(caught))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-56 lg:col-span-2" />
          <Skeleton className="h-56" />
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <Card className="p-6">
        <p className="text-[13.5px] font-medium text-rose-700">{error ?? 'Could not load your dashboard.'}</p>
        <Button className="mt-4" variant="secondary" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </Card>
    )
  }

  const name = firstName(user?.name ?? data.user.name)
  const tone = scoreTone(data.readiness.score)

  return (
    <div>
      <PageHeader
        eyebrow="Career dashboard"
        title={`${greeting()}, ${name}.`}
        description={
          profile?.targetRole
            ? `You are building towards ${profile.targetRole}. Here is where you stand today.`
            : 'Here is where you stand today across resumes, roadmap and interview practice.'
        }
        action={
          <>
            <Link to="/app/resume">
              <Button variant="secondary" size="sm">
                <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
                Analyze resume
              </Button>
            </Link>
            <Link to="/app/roadmap">
              <Button size="sm">
                <Route className="h-3.5 w-3.5" aria-hidden="true" />
                {data.roadmap ? 'Open roadmap' : 'Build roadmap'}
              </Button>
            </Link>
          </>
        }
      />

      {/* Readiness + insights */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="relative overflow-hidden p-6 lg:col-span-2">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gold/10 blur-2xl" aria-hidden="true" />
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="flex flex-col items-center">
              <ProgressRing value={data.readiness.score} label="Readiness" />
              <Badge tone={data.readiness.score >= 70 ? 'success' : data.readiness.score >= 40 ? 'warn' : 'neutral'} className="mt-3">
                {tone.label}
              </Badge>
            </div>
            <div className="flex-1">
              <h2 className="text-[15px] font-semibold text-ink">Career readiness</h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                A weighted estimate of resume quality, roadmap progress, interview practice and consistency. It moves as you do.
              </p>
              <div className="mt-4 space-y-3">
                {data.readiness.breakdown.map((item) => (
                  <div key={item.label}>
                    <div className="mb-1 flex items-center justify-between text-[11.5px]">
                      <span className="font-medium text-ink-soft">{item.label}</span>
                      <span className="text-muted">
                        {item.value}% <span className="text-ink/25">· weight {item.weight}%</span>
                      </span>
                    </div>
                    <ProgressBar value={item.value} tone={item.value >= 70 ? 'gold' : 'sky'} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-gold-deep" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-ink">Recent AI insights</h2>
          </div>
          <ul className="mt-4 space-y-3">
            {data.insights.slice(0, 4).map((insight) => (
              <li key={insight} className="flex gap-2.5 text-[12px] leading-relaxed text-ink-soft">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                {insight}
              </li>
            ))}
            {data.insights.length === 0 && <li className="text-[12px] text-muted">Run an analysis to see insights here.</li>}
          </ul>
          <div className="mt-5 rounded-xl border border-gold/25 bg-gold/[0.06] p-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-gold-deep">Suggested next step</p>
            <p className="mt-1 text-[12px] leading-snug text-ink-soft">
              {data.roadmap?.nextTask?.title ?? (data.resumes.length === 0 ? 'Analyze your resume to set a baseline.' : 'Generate a roadmap to structure your next 6 months.')}
            </p>
          </div>
        </Card>
      </div>

      {/* Stat row */}
      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Resume score"
          value={data.resumes[0]?.score ?? 0}
          suffix="/100"
          hint={data.resumes.length ? `${data.counts.resumes} analyses` : 'Not analyzed yet'}
          icon={FileSearch}
          to="/app/resume"
        />
        <StatCard
          label="Roadmap progress"
          value={data.roadmap?.progress.percent ?? 0}
          suffix="%"
          hint={data.roadmap ? `${data.roadmap.progress.done}/${data.roadmap.progress.total} tasks` : 'No roadmap yet'}
          icon={Route}
          to="/app/roadmap"
        />
        <StatCard
          label="Interview average"
          value={data.interview.average}
          suffix="/100"
          hint={`${data.counts.interviews} answers scored`}
          icon={MessagesSquare}
          to="/app/interview"
        />
        <StatCard
          label="Saved projects"
          value={data.counts.savedProjects}
          hint="Portfolio ideas kept"
          icon={FolderKanban}
          to="/app/projects"
        />
      </div>

      {/* Roadmap + skills */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Current roadmap</h2>
              <p className="mt-1 text-[12px] text-muted">
                {data.roadmap ? data.roadmap.title : 'No roadmap generated yet.'}
              </p>
            </div>
            {data.roadmap && <Badge tone="gold">{data.roadmap.progress.percent}%</Badge>}
          </div>

          {data.roadmap ? (
            <>
              <ProgressBar value={data.roadmap.progress.percent} className="mt-4" />
              <ul className="mt-5 space-y-3">
                {data.roadmap.stages.map((stage, index) => (
                  <li key={stage.name} className="flex items-center gap-3">
                    <span
                      className={cn(
                        'grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[10px] font-semibold',
                        stage.percent === 100
                          ? 'border-gold/50 bg-gold/15 text-gold-deep'
                          : 'border-ink/15 text-ink-soft',
                      )}
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[12.5px] font-medium text-ink">{stage.name}</p>
                        <span className="shrink-0 text-[11px] text-muted">{stage.percent}%</span>
                      </div>
                      <ProgressBar value={stage.percent} className="mt-1.5" tone={stage.percent === 100 ? 'gold' : 'sky'} />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-ink/[0.07] pt-4">
                <p className="text-[11.5px] leading-snug text-muted">
                  {data.roadmap.nextTask ? (
                    <>
                      Next: <span className="font-medium text-ink-soft">{data.roadmap.nextTask.title}</span>
                    </>
                  ) : (
                    'Every task is complete. Time to apply.'
                  )}
                </p>
                <Link to="/app/roadmap">
                  <Button variant="ghost" size="sm">
                    Open
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </Link>
              </div>
            </>
          ) : (
            <EmptyState
              icon={<Route className="h-5 w-5" />}
              title="Build your first roadmap"
              description="Turn your target role into five stages of objectives, projects and tasks sized to your week."
              action={
                <Link to="/app/roadmap">
                  <Button size="sm">Generate roadmap</Button>
                </Link>
              }
            />
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Skill development</h2>
              <p className="mt-1 text-[12px] text-muted">Levels come from completed roadmap tasks per skill.</p>
            </div>
            <TrendingUp className="h-4 w-4 text-gold-deep" aria-hidden="true" />
          </div>

          {data.skills.length > 0 ? (
            <div className="mt-5 space-y-3.5">
              {data.skills.slice(0, 7).map((skill) => (
                <div key={skill.skill}>
                  <div className="mb-1 flex items-center justify-between text-[12px]">
                    <span className="font-medium text-ink-soft">{skill.skill}</span>
                    <span className="text-muted">{skill.level}%</span>
                  </div>
                  <ProgressBar value={skill.level} tone={skill.level >= 70 ? 'gold' : 'sky'} />
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <p className="text-[12px] leading-relaxed text-muted">
                Generate a roadmap to see skill levels build automatically as you complete tasks.
              </p>
              {profile?.skills.length ? (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {profile.skills.map((skill) => (
                    <span key={skill} className="chip">
                      {skill}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          )}

          {(data.focus.resumeGaps.length > 0 || data.focus.jobGaps.length > 0) && (
            <div className="mt-6 rounded-xl border border-ink/[0.07] bg-ivory/70 p-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">Gaps to close next</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[...new Set([...data.focus.jobGaps, ...data.focus.resumeGaps])].slice(0, 8).map((gap) => (
                  <span key={gap} className="rounded-full border border-gold/30 bg-gold/[0.07] px-2.5 py-0.5 text-[11px] font-medium text-gold-deep">
                    {gap}
                  </span>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* History row */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-semibold text-ink">Resume analyses</h2>
            <Link to="/app/resume" className="text-muted transition hover:text-ink" aria-label="Open resume analyzer">
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          {data.resumes.length === 0 ? (
            <p className="mt-3 text-[12px] leading-relaxed text-muted">No analyses yet. Upload a resume to get a scored review.</p>
          ) : (
            <ul className="mt-3 divide-y divide-ink/[0.06]">
              {data.resumes.slice(0, 4).map((resume) => (
                <li key={resume.id}>
                  <Link
                    to={`/app/resume?id=${resume.id}`}
                    className="flex items-center justify-between gap-2 py-2.5 transition hover:opacity-75"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-medium text-ink">{resume.targetRole}</p>
                      <p className="text-[10.5px] text-muted">{relativeTime(resume.createdAt)}</p>
                    </div>
                    <Badge tone={resume.score >= 75 ? 'success' : resume.score >= 55 ? 'warn' : 'danger'}>{resume.score}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-semibold text-ink">Interview practice</h2>
            <Link to="/app/interview" className="text-muted transition hover:text-ink" aria-label="Open mock interview">
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          {data.interview.sessions.length === 0 ? (
            <p className="mt-3 text-[12px] leading-relaxed text-muted">
              No mock interviews yet. One session is usually enough to find your weak spots.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-ink/[0.06]">
              {data.interview.sessions.slice(0, 4).map((session) => (
                <li key={session.id} className="py-2.5">
                  <p className="truncate text-[12px] font-medium text-ink">
                    {session.category} · {session.difficulty}
                  </p>
                  <p className="text-[10.5px] text-muted">
                    {session.role} · {relativeTime(session.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-semibold text-ink">Saved projects</h2>
            <Link to="/app/projects" className="text-muted transition hover:text-ink" aria-label="Open projects">
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          {data.savedProjects.length === 0 ? (
            <p className="mt-3 text-[12px] leading-relaxed text-muted">
              Nothing saved yet. Ask for project ideas tailored to your target role.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {data.savedProjects.slice(0, 4).map((saved) => (
                <li key={saved.id} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                  <div>
                    <p className="text-[12px] font-medium leading-snug text-ink">{saved.project.title ?? 'Untitled project'}</p>
                    <p className="text-[10.5px] text-muted">{saved.project.difficulty ?? 'Project'}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {data.matches.length > 0 && (
        <Card className="mt-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-semibold text-ink">Recent job matches</h2>
            <Link to="/app/match" className="text-[11.5px] font-semibold text-muted transition hover:text-ink">
              Open matcher
            </Link>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {data.matches.map((match) => (
              <div key={match.id} className="flex items-center justify-between gap-3 rounded-xl border border-ink/[0.07] bg-ivory/60 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium text-ink">{match.jobTitle || 'Untitled role'}</p>
                  <p className="text-[10.5px] text-muted">
                    {match.company || 'No company'} · {relativeTime(match.createdAt)}
                  </p>
                </div>
                <Badge tone="sky">
                  <Target className="h-3 w-3" aria-hidden="true" />
                  {match.matchScore}%
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/[0.06] bg-beige/30 px-4 py-3">
        <AiDisclaimer />
        <Link to="/app/profile" className="text-[11.5px] font-semibold text-ink-soft hover:text-ink">
          Edit profile
        </Link>
      </div>
    </div>
  )
}

function StatCard({
  label,
  value,
  suffix,
  hint,
  icon: Icon,
  to,
}: {
  label: string
  value: number
  suffix?: string
  hint: string
  icon: typeof FileSearch
  to: string
}) {
  return (
    <Link
      to={to}
      className="group rounded-2xl border border-ink/[0.08] bg-card p-4 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:border-gold/35 hover:shadow-lift"
    >
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">{label}</span>
        <Icon className="h-3.5 w-3.5 text-gold-deep/70 transition group-hover:text-gold-deep" aria-hidden="true" />
      </div>
      <p className="mt-2 font-display text-[1.7rem] leading-none text-ink">
        <Counter value={value} />
        {suffix && <span className="ml-0.5 text-[11px] font-sans font-medium text-muted">{suffix}</span>}
      </p>
      <p className="mt-1.5 truncate text-[10.5px] text-muted">{hint}</p>
    </Link>
  )
}
