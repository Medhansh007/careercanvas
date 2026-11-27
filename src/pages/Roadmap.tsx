import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FolderKanban,
  ListChecks,
  RefreshCw,
  Route,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { AiDisclaimer, PageHeader } from '../components/AppShell'
import { Badge, Button, Card, Field, Modal, ProgressBar, ProgressRing, Select, Skeleton, Textarea, useToast } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Roadmap } from '../lib/types'
import { cn, formatDate } from '../lib/utils'

export default function RoadmapPage() {
  const { profile, health } = useAuth()
  const toast = useToast()
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [timeline, setTimeline] = useState(profile?.timeline || '6 months')
  const [expanded, setExpanded] = useState<number[]>([0])
  const [pendingTask, setPendingTask] = useState<string | null>(null)
  const [regenIndex, setRegenIndex] = useState<number | null>(null)
  const [instruction, setInstruction] = useState('')
  const [regenerating, setRegenerating] = useState(false)

  useEffect(() => {
    api
      .getRoadmap()
      .then((data) => setRoadmap(data.roadmap))
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false))
  }, [])

  const nextIncomplete = useMemo(() => {
    if (!roadmap) return null
    for (let stageIndex = 0; stageIndex < roadmap.stages.length; stageIndex += 1) {
      const stage = roadmap.stages[stageIndex]
      const taskIndex = stage.tasks.findIndex((task) => !task.done)
      if (taskIndex >= 0) return { stageIndex, taskIndex, title: stage.tasks[taskIndex].title, stage: stage.name }
    }
    return null
  }, [roadmap])

  async function generate() {
    setError(null)
    setGenerating(true)
    try {
      const data = await api.generateRoadmap({ timeline })
      setRoadmap(data.roadmap)
      setExpanded([0])
      toast('Roadmap generated. Start with stage one.', 'success')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setGenerating(false)
    }
  }

  async function toggleTask(stageIndex: number, taskIndex: number, done: boolean) {
    if (!roadmap) return
    const key = `${stageIndex}:${taskIndex}`
    setPendingTask(key)
    try {
      const data = await api.toggleTask({ stageIndex, taskIndex, done })
      setRoadmap(data.roadmap)
    } catch (caught) {
      toast(errorMessage(caught), 'error')
    } finally {
      setPendingTask(null)
    }
  }

  async function regenerateStage() {
    if (regenIndex === null) return
    setRegenerating(true)
    try {
      const data = await api.regenerateStage({ stageIndex: regenIndex, instruction: instruction || undefined })
      setRoadmap(data.roadmap)
      setRegenIndex(null)
      setInstruction('')
      toast('Stage rewritten. Tasks reset for that stage.', 'success')
    } catch (caught) {
      toast(errorMessage(caught), 'error')
    } finally {
      setRegenerating(false)
    }
  }

  function toggleExpanded(index: number) {
    setExpanded((current) => (current.includes(index) ? current.filter((item) => item !== index) : [...current, index]))
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-60" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
        <Skeleton className="h-40" />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        eyebrow="Career roadmap"
        title={roadmap ? roadmap.title : 'Design your path, one stage at a time.'}
        description={
          roadmap
            ? roadmap.summary
            : 'CareerCanvas turns your target role, experience and weekly hours into five stages you can actually finish.'
        }
        action={
          roadmap ? (
            <Button variant="secondary" size="sm" onClick={generate} loading={generating}>
              {!generating && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
              Regenerate roadmap
            </Button>
          ) : undefined
        }
      />

      {!roadmap && (
        <div className="grid gap-4 lg:grid-cols-[1fr_0.85fr]">
          <Card className="p-6">
            <div className="flex items-center gap-2">
              <Route className="h-4 w-4 text-gold-deep" aria-hidden="true" />
              <h2 className="text-[14px] font-semibold text-ink">Generate your roadmap</h2>
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
              Built from your profile: {profile?.targetRole || 'target role'}, {profile?.experience || 'experience level'},{' '}
              {profile?.hoursPerWeek || 8} hrs/week.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Target role" htmlFor="role">
                <Select id="role" value={profile?.targetRole ?? ''} disabled>
                  <option value={profile?.targetRole ?? ''}>{profile?.targetRole ?? 'Set in profile'}</option>
                </Select>
              </Field>
              <Field label="Desired timeline" htmlFor="timeline">
                <Select id="timeline" value={timeline} onChange={(event) => setTimeline(event.target.value)}>
                  {['3 months', '6 months', '9 months', '12 months', 'Flexible'].map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            {error && (
              <div
                className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-700"
                role="alert"
              >
                <span className="min-w-0 flex-1">{error}</span>
                <Button size="sm" variant="secondary" onClick={generate} loading={generating}>
                  Try again
                </Button>
              </div>
            )}

            <Button className="mt-5" onClick={generate} loading={generating}>
              {!generating && <Wand2 className="h-4 w-4" aria-hidden="true" />}
              {generating ? 'Building your stages…' : 'Generate my roadmap'}
            </Button>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Badge tone="sky">5 stages</Badge>
              <Badge tone="neutral">Checklist tasks</Badge>
              <Badge tone="gold">Free resources</Badge>
            </div>

            {health && !health.aiConfigured && (
              <p className="mt-4 text-[11.5px] leading-relaxed text-amber-700">
                AI is not configured on this deployment yet, so generation will fail until an OpenRouter key is added.
              </p>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-[14px] font-semibold text-ink">Every stage includes</h2>
            <ul className="mt-4 space-y-3">
              {[
                { icon: ListChecks, text: 'Learning objectives you can measure' },
                { icon: Sparkles, text: 'The exact skills that stage unlocks' },
                { icon: FolderKanban, text: 'Concrete projects to prove each skill' },
                { icon: BookOpen, text: 'Curated free resources, not invented links' },
                { icon: CheckCircle2, text: 'Tasks sized to a few hours each' },
              ].map((item) => (
                <li key={item.text} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                  <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden="true" />
                  {item.text}
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-xl border border-sky/60 bg-powder/40 p-3.5">
              <p className="text-[11.5px] leading-relaxed text-ink-soft">
                Your progress is saved to your account. Complete tasks and your dashboard readiness score moves with you.
              </p>
            </div>
          </Card>
        </div>
      )}

      {roadmap && (
        <>
          <Card className="relative overflow-hidden p-6">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gold/10 blur-2xl" aria-hidden="true" />
            <div className="flex flex-col items-center gap-6 sm:flex-row">
              <ProgressRing value={roadmap.progress.percent} size={148} label="Complete" />
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="gold">{roadmap.targetRole}</Badge>
                  <Badge tone="neutral">{roadmap.progress.done}/{roadmap.progress.total} tasks</Badge>
                  <Badge tone="neutral">Created {formatDate(roadmap.createdAt)}</Badge>
                </div>
                <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
                  {nextIncomplete
                    ? `Next up in ${nextIncomplete.stage}: ${nextIncomplete.title}`
                    : 'Every task is complete. Shift to applications and interview practice.'}
                </p>
                <ProgressBar value={roadmap.progress.percent} className="mt-4" />
              </div>
            </div>
          </Card>

          <div className="mt-6 relative">
            <div className="absolute bottom-6 left-[19px] top-6 w-px bg-ink/10 sm:left-[23px]" aria-hidden="true" />
            <div className="space-y-3">
              {roadmap.stages.map((stage, stageIndex) => {
                const open = expanded.includes(stageIndex)
                return (
                  <div key={`${stage.name}-${stageIndex}`} className="relative pl-12 sm:pl-16">
                    <span
                      className={cn(
                        'absolute left-0 top-5 z-10 grid h-10 w-10 place-items-center rounded-full border-2 bg-card text-[12px] font-semibold shadow-soft sm:h-12 sm:w-12 sm:text-[13px]',
                        stage.progress.percent === 100
                          ? 'border-gold bg-gold/15 text-gold-deep'
                          : 'border-ink/15 text-ink-soft',
                      )}
                    >
                      {stage.progress.percent === 100 ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : stageIndex + 1}
                    </span>

                    <Card className={cn('overflow-hidden transition-shadow', open && 'shadow-lift')}>
                      <button
                        type="button"
                        onClick={() => toggleExpanded(stageIndex)}
                        aria-expanded={open}
                        className="flex w-full items-center gap-4 px-5 py-4 text-left"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate text-[14.5px] font-semibold text-ink">{stage.name}</h3>
                            <span className="text-[10.5px] text-muted">{stage.duration}</span>
                          </div>
                          <div className="mt-2 flex items-center gap-3">
                            <ProgressBar value={stage.progress.percent} className="max-w-[220px]" tone={stage.progress.percent === 100 ? 'gold' : 'sky'} />
                            <span className="text-[10.5px] font-medium text-muted">
                              {stage.progress.done}/{stage.progress.total}
                            </span>
                          </div>
                        </div>
                        <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted transition-transform', open && 'rotate-180')} aria-hidden="true" />
                      </button>

                      <AnimatePresence initial={false}>
                        {open && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                            className="overflow-hidden"
                          >
                            <div className="border-t border-ink/[0.06] px-5 py-5">
                              <div className="grid gap-5 sm:grid-cols-2">
                                <div>
                                  <p className="eyebrow mb-2">Learning objectives</p>
                                  <ul className="space-y-1.5">
                                    {stage.objectives.map((objective) => (
                                      <li key={objective} className="flex gap-2 text-[12px] leading-relaxed text-ink-soft">
                                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                                        {objective}
                                      </li>
                                    ))}
                                  </ul>

                                  <p className="eyebrow mb-2 mt-5">Skills unlocked</p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {stage.skills.map((skill) => (
                                      <span key={skill} className="chip">
                                        {skill}
                                      </span>
                                    ))}
                                  </div>
                                </div>

                                <div>
                                  <p className="eyebrow mb-2">Projects to build</p>
                                  <ul className="space-y-1.5">
                                    {stage.projects.map((project) => (
                                      <li key={project} className="flex gap-2 text-[12px] leading-relaxed text-ink-soft">
                                        <FolderKanban className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-deep/70" aria-hidden="true" />
                                        {project}
                                      </li>
                                    ))}
                                  </ul>

                                  <p className="eyebrow mb-2 mt-5">Free resources</p>
                                  <ul className="space-y-1.5">
                                    {stage.resources.map((resource) => (
                                      <li key={resource.url}>
                                        <a
                                          href={resource.url}
                                          target="_blank"
                                          rel="noreferrer noopener"
                                          className="group inline-flex items-start gap-1.5 text-[12px] leading-snug text-ink-soft hover:text-gold-deep"
                                        >
                                          <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                                          <span>
                                            {resource.title}
                                            <span className="ml-1 text-[10px] uppercase tracking-wide text-muted">{resource.type}</span>
                                          </span>
                                        </a>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </div>

                              <div className="mt-5 border-t border-ink/[0.06] pt-4">
                                <div className="mb-2 flex items-center justify-between">
                                  <p className="eyebrow">Checklist</p>
                                  <Button variant="ghost" size="sm" onClick={() => setRegenIndex(stageIndex)}>
                                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                    Rewrite stage
                                  </Button>
                                </div>
                                <ul className="space-y-0.5">
                                  {stage.tasks.map((task, taskIndex) => {
                                    const key = `${stageIndex}:${taskIndex}`
                                    return (
                                      <li key={`${task.title}-${taskIndex}`}>
                                        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-2 transition hover:bg-ivory/70">
                                          <input
                                            type="checkbox"
                                            checked={task.done}
                                            disabled={pendingTask === key}
                                            onChange={(event) => toggleTask(stageIndex, taskIndex, event.target.checked)}
                                            className="mt-0.5 h-4 w-4 accent-[#B08F4C]"
                                          />
                                          <span className={cn('text-[12.5px] leading-relaxed', task.done ? 'text-muted line-through' : 'text-ink-soft')}>
                                            {task.title}
                                          </span>
                                        </label>
                                      </li>
                                    )
                                  })}
                                </ul>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </Card>
                  </div>
                )
              })}
            </div>
          </div>

          <AiDisclaimer className="mt-6" />
        </>
      )}

      <Modal
        open={regenIndex !== null}
        onClose={() => {
          setRegenIndex(null)
          setInstruction('')
        }}
        title="Rewrite this stage"
        description="The AI will generate a fresh version of this stage. Completed tasks in it will reset."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setRegenIndex(null)
                setInstruction('')
              }}
            >
              Cancel
            </Button>
            <Button onClick={regenerateStage} loading={regenerating}>
              {!regenerating && <Sparkles className="h-4 w-4" aria-hidden="true" />}
              Rewrite stage
            </Button>
          </>
        }
      >
        <Field label="Anything specific?" htmlFor="instruction" hint="Optional — e.g. “more SQL practice, less theory”.">
          <Textarea
            id="instruction"
            value={instruction}
            onChange={(event) => setInstruction(event.target.value)}
            placeholder="Make this stage more practical and add two project ideas…"
            rows={3}
          />
        </Field>
      </Modal>
    </div>
  )
}
