import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Bookmark, BookmarkCheck, ChevronDown, Clock, FolderKanban, Lightbulb, Sparkles, Trash2, Wand2 } from 'lucide-react'
import { AiDisclaimer, PageHeader } from '../components/AppShell'
import { Badge, Button, Card, EmptyState, Field, Input, Segmented, Skeleton, useToast } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { RecommendedProject, SavedProject } from '../lib/types'
import { cn } from '../lib/utils'

type Filter = 'All' | 'Beginner' | 'Intermediate' | 'Advanced'

export default function Projects() {
  const { profile } = useAuth()
  const toast = useToast()
  const [projects, setProjects] = useState<RecommendedProject[]>([])
  const [saved, setSaved] = useState<SavedProject[]>([])
  const [focus, setFocus] = useState('')
  const [filter, setFilter] = useState<Filter>('All')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [savedTitles, setSavedTitles] = useState<Set<string>>(new Set())
  const [showSaved, setShowSaved] = useState(false)

  useEffect(() => {
    api
      .savedProjects()
      .then((data) => {
        setSaved(data.saved)
        setSavedTitles(new Set(data.saved.map((item) => String(item.project.title ?? ''))))
      })
      .catch(() => undefined)
  }, [])

  async function generate() {
    setError(null)
    setLoading(true)
    try {
      const data = await api.generateProjects({ focus: focus || undefined })
      setProjects(data.projects)
      toast('Six project ideas ready.', 'success')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setLoading(false)
    }
  }

  async function save(project: RecommendedProject) {
    try {
      await api.saveProject(project)
      setSavedTitles((current) => new Set(current).add(project.title))
      const refreshed = await api.savedProjects()
      setSaved(refreshed.saved)
      toast('Saved to your project list.', 'success')
    } catch (caught) {
      toast(errorMessage(caught), 'error')
    }
  }

  async function remove(id: string) {
    try {
      await api.deleteSavedProject(id)
      setSaved((current) => current.filter((item) => item.id !== id))
      toast('Removed from saved projects.', 'info')
    } catch (caught) {
      toast(errorMessage(caught), 'error')
    }
  }

  const visible = filter === 'All' ? projects : projects.filter((project) => project.difficulty === filter)

  return (
    <div>
      <PageHeader
        eyebrow="Project recommender"
        title="Build proof, not just skills."
        description={`Portfolio projects chosen for ${profile?.targetRole || 'your target role'} and the skills you already have.`}
        action={
          <Button variant="secondary" size="sm" onClick={() => setShowSaved((value) => !value)}>
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            Saved ({saved.length})
          </Button>
        }
      />

      {showSaved && (
        <Card className="mb-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-semibold text-ink">Saved projects</h2>
            <button type="button" onClick={() => setShowSaved(false)} className="text-[11.5px] text-muted hover:text-ink">
              Close
            </button>
          </div>
          {saved.length === 0 ? (
            <p className="mt-3 text-[12px] text-muted">Nothing saved yet. Generate ideas and bookmark the ones you want to build.</p>
          ) : (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {saved.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 rounded-xl border border-ink/[0.07] bg-ivory/60 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-ink">{item.project.title ?? 'Untitled project'}</p>
                    <p className="text-[10.5px] text-muted">{item.project.difficulty ?? 'Project'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    className="rounded-lg p-1.5 text-muted transition hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Remove ${item.project.title ?? 'project'}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field
            label="What do you want to work on?"
            htmlFor="focus"
            hint="Optional. e.g. “something with real datasets” or “a project for a fintech interview”."
            className="flex-1"
          >
            <Input
              id="focus"
              value={focus}
              onChange={(event) => setFocus(event.target.value)}
              placeholder="Any focus for these projects?"
            />
          </Field>
          <Button onClick={generate} loading={loading} className="sm:mb-0.5">
            {!loading && <Wand2 className="h-4 w-4" aria-hidden="true" />}
            {loading ? 'Thinking…' : projects.length ? 'Regenerate ideas' : 'Recommend projects'}
          </Button>
        </div>

        {error && (
          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-700"
            role="alert"
          >
            <span className="min-w-0 flex-1">{error}</span>
            <Button size="sm" variant="secondary" onClick={generate} loading={loading}>
              Try again
            </Button>
          </div>
        )}
      </Card>

      {loading && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-52" />
          ))}
        </div>
      )}

      {!loading && projects.length === 0 && (
        <div className="mt-4">
          <EmptyState
            icon={<FolderKanban className="h-5 w-5" />}
            title="No project ideas yet"
            description="Ask for recommendations and CareerCanvas will return six projects across beginner, intermediate and advanced levels."
            action={
              <Button onClick={generate} size="sm">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Recommend projects
              </Button>
            }
          />
        </div>
      )}

      {!loading && projects.length > 0 && (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'All', label: `All (${projects.length})` },
                { value: 'Beginner', label: 'Beginner' },
                { value: 'Intermediate', label: 'Intermediate' },
                { value: 'Advanced', label: 'Advanced' },
              ]}
            />
            <p className="text-[11px] text-muted">Saved ideas stay in your account for later.</p>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {visible.map((project, index) => {
              const key = `${project.title}-${index}`
              const open = expanded === key
              const isSaved = savedTitles.has(project.title)
              return (
                <motion.article
                  key={key}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: index * 0.04 }}
                  className="group flex h-full flex-col rounded-2xl border border-ink/[0.08] bg-card p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-gold/35 hover:shadow-lift"
                >
                  <div className="flex items-start justify-between gap-3">
                    <Badge
                      tone={project.difficulty === 'Beginner' ? 'success' : project.difficulty === 'Intermediate' ? 'sky' : 'gold'}
                    >
                      {project.difficulty}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => save(project)}
                      disabled={isSaved}
                      className={cn(
                        'rounded-lg p-1.5 transition',
                        isSaved ? 'text-gold-deep' : 'text-muted hover:bg-ivory hover:text-ink',
                      )}
                      aria-label={isSaved ? 'Already saved' : `Save ${project.title}`}
                    >
                      {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    </button>
                  </div>

                  <h3 className="mt-3 text-[15px] font-semibold leading-snug text-ink">{project.title}</h3>
                  <p className="mt-2 text-[12px] leading-relaxed text-muted">{project.problem}</p>

                  <div className="mt-3 flex flex-wrap gap-1">
                    {project.tech.slice(0, 5).map((tech) => (
                      <span key={tech} className="rounded-full bg-ivory px-2 py-0.5 text-[10.5px] font-medium text-ink-soft">
                        {tech}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center gap-3 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {project.time || 'Flexible'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FolderKanban className="h-3 w-3" aria-hidden="true" />
                      {project.features.length} features
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : key)}
                    aria-expanded={open}
                    className="mt-4 inline-flex items-center gap-1 text-[11.5px] font-semibold text-ink-soft transition hover:text-gold-deep"
                  >
                    {open ? 'Hide details' : 'See features and tips'}
                    <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} aria-hidden="true" />
                  </button>

                  {open && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 space-y-3 border-t border-ink/[0.06] pt-3">
                      <div>
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">Features</p>
                        <ul className="mt-1.5 space-y-1">
                          {project.features.map((feature) => (
                            <li key={feature} className="flex gap-2 text-[11.5px] leading-relaxed text-ink-soft">
                              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                              {feature}
                            </li>
                          ))}
                        </ul>
                      </div>
                      {project.outcomes.length > 0 && (
                        <div>
                          <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">You will learn</p>
                          <ul className="mt-1.5 space-y-1">
                            {project.outcomes.map((outcome) => (
                              <li key={outcome} className="text-[11.5px] leading-relaxed text-ink-soft">
                                · {outcome}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {project.portfolioTips.length > 0 && (
                        <div className="rounded-xl border border-gold/25 bg-gold/[0.06] p-3">
                          <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-gold-deep">
                            <Lightbulb className="h-3 w-3" aria-hidden="true" />
                            Portfolio tips
                          </p>
                          <ul className="mt-1.5 space-y-1">
                            {project.portfolioTips.map((tip) => (
                              <li key={tip} className="text-[11.5px] leading-relaxed text-ink-soft">
                                {tip}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </motion.div>
                  )}
                </motion.article>
              )
            })}
          </div>
          <AiDisclaimer className="mt-6" />
        </>
      )}
    </div>
  )
}
