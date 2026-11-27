import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  Brain,
  Briefcase,
  CheckCircle2,
  MessageSquare,
  Mic,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react'
import { AiDisclaimer, PageHeader } from '../components/AppShell'
import { Badge, Button, Card, EmptyState, Field, Input, ProgressBar, Select, Skeleton, Textarea, useToast } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { InterviewFeedback, InterviewSession, InterviewSessionSummary } from '../lib/types'
import { cn, relativeTime, scoreTone } from '../lib/utils'

const CATEGORIES = [
  { name: 'Technical', icon: Brain, description: 'Fundamentals, tools and problem solving for the role.' },
  { name: 'HR', icon: Briefcase, description: 'Motivation, fit, salary expectations and career story.' },
  { name: 'Behavioral', icon: Users, description: 'STAR-style questions about how you actually work.' },
  { name: 'Project-based', icon: MessageSquare, description: 'Deep dives into what you built and the decisions behind it.' },
]

const DIFFICULTIES = ['Junior', 'Mid-level', 'Senior']

export default function Interview() {
  const { profile } = useAuth()
  const toast = useToast()

  const [phase, setPhase] = useState<'setup' | 'active' | 'done'>('setup')
  const [role, setRole] = useState(profile?.targetRole ?? '')
  const [category, setCategory] = useState('Technical')
  const [difficulty, setDifficulty] = useState('Junior')
  const [starting, setStarting] = useState(false)
  const [session, setSession] = useState<InterviewSession | null>(null)
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<InterviewFeedback | null>(null)
  const [completed, setCompleted] = useState<{ question: string; score: number }[]>([])
  const [error, setError] = useState<string | null>(null)
  const [sessions, setSessions] = useState<InterviewSessionSummary[]>([])
  const [loadingHistory, setLoadingHistory] = useState(true)

  useEffect(() => {
    api
      .interviewSessions()
      .then((data) => setSessions(data.sessions))
      .catch(() => undefined)
      .finally(() => setLoadingHistory(false))
  }, [])

  async function start() {
    setError(null)
    if (!role.trim()) {
      setError('Choose the role you are interviewing for.')
      return
    }
    setStarting(true)
    try {
      const data = await api.interviewQuestions({ role, category, difficulty })
      setSession(data)
      setIndex(0)
      setAnswer('')
      setFeedback(null)
      setCompleted([])
      setPhase('active')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setStarting(false)
    }
  }

  async function submitAnswer() {
    if (!session) return
    setError(null)
    if (answer.trim().length < 20) {
      setError('Write a fuller answer (at least 20 characters) so the feedback is useful.')
      return
    }
    setSubmitting(true)
    try {
      const data = await api.interviewFeedback({
        sessionId: session.sessionId,
        question: session.questions[index].question,
        answer,
      })
      setFeedback(data.feedback)
      setCompleted((current) => [...current, { question: session.questions[index].question, score: data.feedback.score }])
      api
        .interviewSessions()
        .then((result) => setSessions(result.sessions))
        .catch(() => undefined)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  function next() {
    if (!session) return
    if (index + 1 >= session.questions.length) {
      setPhase('done')
      return
    }
    setIndex((current) => current + 1)
    setAnswer('')
    setFeedback(null)
    setError(null)
  }

  function restart() {
    setPhase('setup')
    setSession(null)
    setFeedback(null)
    setAnswer('')
    setIndex(0)
    setCompleted([])
  }

  const average = completed.length ? Math.round(completed.reduce((sum, item) => sum + item.score, 0) / completed.length) : 0
  const currentQuestion = session?.questions[index]

  return (
    <div>
      <PageHeader
        eyebrow="Mock interview studio"
        title={phase === 'active' ? `${session?.category} interview · ${difficulty}` : 'Rehearse before it counts.'}
        description={
          phase === 'active'
            ? `Question ${index + 1} of ${session?.questions.length} for ${session?.role}. Answer in your own words — you will get scored feedback immediately.`
            : 'Pick a role, category and difficulty. Every answer gets structured feedback, a stronger sample and likely follow-ups.'
        }
        action={
          phase !== 'setup' ? (
            <Button variant="secondary" size="sm" onClick={restart}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              New session
            </Button>
          ) : undefined
        }
      />

      {phase === 'setup' && (
        <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <Card className="p-6">
            <div className="space-y-5">
              <Field label="Target role" htmlFor="interview-role">
                <Input
                  id="interview-role"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  placeholder="e.g. Frontend Developer"
                />
              </Field>

              <div>
                <p className="label mb-2">Interview category</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {CATEGORIES.map((item) => {
                    const active = category === item.name
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => setCategory(item.name)}
                        aria-pressed={active}
                        className={cn(
                          'rounded-xl border p-3.5 text-left transition',
                          active ? 'border-gold/50 bg-gold/[0.07] shadow-soft' : 'border-ink/[0.08] hover:border-ink/20 hover:bg-ivory/60',
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <item.icon className={cn('h-4 w-4', active ? 'text-gold-deep' : 'text-muted')} aria-hidden="true" />
                          <span className="text-[12.5px] font-semibold text-ink">{item.name}</span>
                        </span>
                        <span className="mt-1 block text-[11px] leading-snug text-muted">{item.description}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <Field label="Difficulty" htmlFor="difficulty">
                <Select id="difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
                  {DIFFICULTIES.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Select>
              </Field>

              {error && (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-700"
                  role="alert"
                >
                  <span className="min-w-0 flex-1">{error}</span>
                  <Button size="sm" variant="secondary" onClick={start} loading={starting}>
                    Try again
                  </Button>
                </div>
              )}

              <Button className="w-full" onClick={start} loading={starting}>
                {!starting && <Mic className="h-4 w-4" aria-hidden="true" />}
                {starting ? 'Preparing questions…' : 'Start mock interview'}
              </Button>
              <AiDisclaimer />
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[13.5px] font-semibold text-ink">Previous sessions</h2>
              <Trophy className="h-4 w-4 text-gold-deep" aria-hidden="true" />
            </div>

            {loadingHistory ? (
              <div className="mt-4 space-y-2">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            ) : sessions.length === 0 ? (
              <EmptyState
                icon={<Mic className="h-5 w-5" />}
                title="No sessions yet"
                description="Your first mock interview will show up here with its average score."
              />
            ) : (
              <ul className="mt-4 space-y-2">
                {sessions.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-ink/[0.07] bg-ivory/50 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-medium text-ink">
                        {item.category} · {item.difficulty}
                      </p>
                      <p className="text-[10.5px] text-muted">
                        {item.role} · {relativeTime(item.createdAt)} · {item.answered} answered
                      </p>
                    </div>
                    {item.avgScore !== null ? (
                      <Badge tone={item.avgScore >= 75 ? 'success' : item.avgScore >= 55 ? 'warn' : 'danger'}>{item.avgScore}</Badge>
                    ) : (
                      <Badge tone="neutral">—</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {phase === 'active' && session && currentQuestion && (
        <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <Badge tone="gold">
                Question {index + 1} / {session.questions.length}
              </Badge>
              <span className="text-[10.5px] uppercase tracking-[0.16em] text-muted">{session.difficulty}</span>
            </div>
            <ProgressBar value={((index + (feedback ? 1 : 0)) / session.questions.length) * 100} className="mt-3" tone="sky" />

            <h2 className="mt-6 font-display text-[1.35rem] leading-snug text-ink">{currentQuestion.question}</h2>
            <p className="mt-2 text-[11.5px] text-muted">The interviewer is assessing: {currentQuestion.focus}</p>

            <div className="mt-5">
              <Field label="Your answer" htmlFor="answer" hint="Use a concrete situation, what you did and the result.">
                <Textarea
                  id="answer"
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder="Type your answer as you would say it…"
                  className="min-h-[200px] text-[13px]"
                  disabled={Boolean(feedback) || submitting}
                />
              </Field>
            </div>

            {error && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-700" role="alert">
                {error}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {!feedback ? (
                <Button onClick={submitAnswer} loading={submitting}>
                  {!submitting && <Sparkles className="h-4 w-4" aria-hidden="true" />}
                  {submitting ? 'Scoring your answer…' : 'Get feedback'}
                </Button>
              ) : (
                <Button onClick={next}>
                  {index + 1 >= session.questions.length ? 'Finish session' : 'Next question'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
              <Button variant="ghost" onClick={() => setAnswer('')} disabled={submitting || Boolean(feedback)}>
                Clear
              </Button>
            </div>
          </Card>

          <div className="space-y-4">
            <AnimatePresence mode="wait">
              {feedback ? (
                <motion.div
                  key="feedback"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="space-y-4"
                >
                  <Card className="p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-[12.5px] font-semibold text-ink">Answer feedback</p>
                      <Badge tone={feedback.score >= 75 ? 'success' : feedback.score >= 55 ? 'warn' : 'danger'}>
                        {feedback.score}/100 · {scoreTone(feedback.score).label}
                      </Badge>
                    </div>
                    <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">{feedback.feedback}</p>
                  </Card>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Card className="p-4">
                      <p className="text-[11.5px] font-semibold text-emerald-700">Strengths</p>
                      <ul className="mt-2 space-y-1.5">
                        {feedback.strengths.map((item) => (
                          <li key={item} className="flex gap-1.5 text-[11.5px] leading-relaxed text-ink-soft">
                            <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" aria-hidden="true" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </Card>
                    <Card className="p-4">
                      <p className="text-[11.5px] font-semibold text-rose-700">Improve</p>
                      <ul className="mt-2 space-y-1.5">
                        {feedback.weaknesses.map((item) => (
                          <li key={item} className="flex gap-1.5 text-[11.5px] leading-relaxed text-ink-soft">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-rose-400" aria-hidden="true" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </Card>
                  </div>

                  <Card className="p-5">
                    <p className="text-[12px] font-semibold text-ink">A stronger version</p>
                    <p className="mt-2 rounded-xl bg-ivory/70 p-3.5 text-[12px] leading-relaxed text-ink-soft">{feedback.improvedAnswer}</p>
                  </Card>

                  <Card className="p-5">
                    <p className="text-[12px] font-semibold text-ink">Likely follow-ups</p>
                    <ul className="mt-2 space-y-1.5">
                      {feedback.followUps.map((item) => (
                        <li key={item} className="flex gap-2 text-[11.5px] leading-relaxed text-ink-soft">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </Card>
                </motion.div>
              ) : (
                <motion.div key="tips" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <Card className="p-5">
                    <p className="text-[12.5px] font-semibold text-ink">Answer structure that scores well</p>
                    <ol className="mt-3 space-y-2.5">
                      {[
                        'Situation — set the scene in one sentence.',
                        'Task — what you were responsible for.',
                        'Action — the specific steps you took (this is where most people under-explain).',
                        'Result — quantify it. Numbers beat adjectives.',
                      ].map((item, itemIndex) => (
                        <li key={item} className="flex gap-2.5">
                          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ivory text-[10px] font-semibold text-ink-soft">
                            {itemIndex + 1}
                          </span>
                          <span className="text-[11.5px] leading-relaxed text-ink-soft">{item}</span>
                        </li>
                      ))}
                    </ol>
                    {completed.length > 0 && (
                      <div className="mt-4 rounded-xl border border-gold/25 bg-gold/[0.06] p-3">
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-gold-deep">Session average</p>
                        <p className="mt-1 font-display text-xl text-ink">{average}/100</p>
                      </div>
                    )}
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      {phase === 'done' && session && (
        <Card className="p-6">
          <div className="flex flex-col items-center py-6 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full border border-gold/40 bg-gold/10 text-gold-deep">
              <Trophy className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-[1.4rem] text-ink">Session complete.</h2>
            <p className="mt-1 text-[12.5px] text-muted">
              {session.category} interview for {session.role} · {session.difficulty}
            </p>
            <p className="mt-5 font-display text-[2.4rem] leading-none text-ink">
              {average}
              <span className="ml-1 text-[13px] font-sans font-medium text-muted">/100 average</span>
            </p>
          </div>

          <ul className="mt-2 divide-y divide-ink/[0.06] border-t border-ink/[0.06]">
            {completed.map((item, itemIndex) => (
              <li key={`${item.question}-${itemIndex}`} className="flex items-center justify-between gap-4 py-3">
                <p className="text-[12px] leading-relaxed text-ink-soft">{item.question}</p>
                <Badge tone={item.score >= 75 ? 'success' : item.score >= 55 ? 'warn' : 'danger'}>{item.score}</Badge>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={restart}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Practice another
            </Button>
            <Button variant="secondary" onClick={() => window.location.assign('/app')}>
              Back to dashboard
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}
