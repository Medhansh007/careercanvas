import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, ClipboardCheck, Sparkles, Target, TriangleAlert } from 'lucide-react'
import { AiDisclaimer, PageHeader } from '../components/AppShell'
import { Badge, Button, Card, Field, Input, ProgressBar, ProgressRing, Skeleton, Textarea, useToast } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import type { JobMatchResponse } from '../lib/types'
import { cn } from '../lib/utils'

export default function Matcher() {
  const toast = useToast()
  const [jobTitle, setJobTitle] = useState('')
  const [company, setCompany] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [resumeText, setResumeText] = useState('')
  const [showResume, setShowResume] = useState(false)
  const [matching, setMatching] = useState(false)
  const [result, setResult] = useState<JobMatchResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [checked, setChecked] = useState<Record<number, boolean>>({})

  async function run() {
    setError(null)
    if (jobDescription.trim().length < 120) {
      setError('Paste the full job description (120+ characters) for a meaningful comparison.')
      return
    }
    setMatching(true)
    try {
      const data = await api.matchJob({
        jobDescription,
        jobTitle: jobTitle || undefined,
        company: company || undefined,
        resumeText: resumeText || undefined,
      })
      setResult(data)
      setChecked({})
      toast('Match analysis ready.', 'success')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setMatching(false)
    }
  }

  const analysis = result?.analysis

  return (
    <div>
      <PageHeader
        eyebrow="Job description matcher"
        title="See the gap before you apply."
        description="Paste a real job posting. CareerCanvas compares it with your resume and skills, then gives you a plan to close the distance."
      />

      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <Card className="h-fit p-6">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Job title" htmlFor="job-title">
                <Input id="job-title" value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} placeholder="Data Analyst" />
              </Field>
              <Field label="Company" htmlFor="company">
                <Input id="company" value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Optional" />
              </Field>
            </div>

            <Field label="Job description" htmlFor="jd" hint="Include responsibilities and requirements.">
              <Textarea
                id="jd"
                className="min-h-[240px] text-[13px]"
                value={jobDescription}
                onChange={(event) => setJobDescription(event.target.value)}
                placeholder="Paste the full posting here…"
              />
            </Field>

            <button
              type="button"
              onClick={() => setShowResume((value) => !value)}
              className="flex w-full items-center justify-between rounded-lg border border-ink/[0.07] bg-ivory/60 px-3 py-2 text-[12px] font-medium text-ink-soft"
              aria-expanded={showResume}
            >
              Use a specific resume (optional)
              <span className="text-muted">{showResume ? '−' : '+'}</span>
            </button>

            {showResume && (
              <Textarea
                value={resumeText}
                onChange={(event) => setResumeText(event.target.value)}
                placeholder="Paste resume text here. Leave empty to use your latest analyzed resume."
                className="min-h-[140px] text-[13px]"
                aria-label="Resume text"
              />
            )}

            {error && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-700"
                role="alert"
              >
                <span className="min-w-0 flex-1">{error}</span>
                <Button size="sm" variant="secondary" onClick={run} loading={matching}>
                  Try again
                </Button>
              </div>
            )}

            <Button className="w-full" onClick={run} loading={matching}>
              {!matching && <Target className="h-4 w-4" aria-hidden="true" />}
              {matching ? 'Comparing…' : 'Match me to this job'}
            </Button>

            <p className="text-[11px] leading-relaxed text-muted">
              CareerCanvas does not access job boards. You paste a posting you found, and it is compared with your own profile.
            </p>
          </div>
        </Card>

        <div className="space-y-4">
          {matching && (
            <Card className="p-6">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <Sparkles className="h-4 w-4 animate-pulse text-gold-deep" aria-hidden="true" />
                Comparing your profile with the posting
              </p>
              <div className="mt-5 space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-10/12" />
                <Skeleton className="h-24 w-full" />
              </div>
            </Card>
          )}

          {!matching && !analysis && (
            <Card className="p-6">
              <h2 className="text-[14px] font-semibold text-ink">What the matcher shows you</h2>
              <ul className="mt-4 space-y-3">
                {[
                  'An estimated skill-match percentage with the evidence behind it',
                  'Matching skills you can lead with in your application',
                  'Missing skills ranked High, Medium or Low priority',
                  'Projects worth highlighting or building to prove fit',
                  'A week-by-week plan and an interview preparation checklist',
                ].map((item) => (
                  <li key={item} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-5 rounded-xl border border-sky/60 bg-powder/40 p-3.5 text-[11.5px] leading-relaxed text-ink-soft">
                A 60% match with a clear plan beats a 95% match you never act on. Use the gaps, not the number.
              </div>
            </Card>
          )}

          {!matching && analysis && result && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              <Card className="p-6">
                <div className="flex flex-col items-center gap-5 sm:flex-row">
                  <ProgressRing value={analysis.matchScore} size={140} label="Match" />
                  <div className="flex-1">
                    <div className="flex flex-wrap gap-2">
                      <Badge tone="sky">{result.jobTitle || 'Target role'}</Badge>
                      {result.company && <Badge tone="neutral">{result.company}</Badge>}
                    </div>
                    <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">{analysis.summary}</p>
                  </div>
                </div>
              </Card>

              <div className="grid gap-4 sm:grid-cols-2">
                <Card className="p-5">
                  <p className="text-[12.5px] font-semibold text-emerald-700">Matching skills</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {analysis.matchingSkills.length ? (
                      analysis.matchingSkills.map((skill) => (
                        <span key={skill} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11.5px] font-medium text-emerald-800">
                          {skill}
                        </span>
                      ))
                    ) : (
                      <p className="text-[12px] text-muted">No direct matches evidenced yet.</p>
                    )}
                  </div>
                </Card>

                <Card className="p-5">
                  <p className="text-[12.5px] font-semibold text-rose-700">Missing skills</p>
                  <ul className="mt-3 space-y-2">
                    {analysis.missingSkills.map((item) => (
                      <li key={item.skill} className="flex items-start gap-2">
                        <Badge tone={item.priority === 'High' ? 'danger' : item.priority === 'Medium' ? 'warn' : 'neutral'}>
                          {item.priority}
                        </Badge>
                        <div>
                          <p className="text-[12px] font-medium text-ink">{item.skill}</p>
                          {item.why && <p className="text-[11px] leading-snug text-muted">{item.why}</p>}
                        </div>
                      </li>
                    ))}
                    {analysis.missingSkills.length === 0 && <p className="text-[12px] text-muted">Nothing critical missing.</p>}
                  </ul>
                </Card>
              </div>

              <Card className="p-5">
                <p className="text-[12.5px] font-semibold text-ink">Learn next</p>
                <div className="mt-3 space-y-2">
                  {analysis.skillsToLearn.map((skill, index) => (
                    <div key={skill} className="flex items-center gap-3">
                      <span className="w-5 text-[10.5px] font-semibold text-muted">{index + 1}</span>
                      <span className="text-[12px] text-ink-soft">{skill}</span>
                      <ProgressBar value={Math.max(12, 100 - index * 16)} className="ml-auto w-24" tone="sky" />
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5">
                <p className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
                  <ClipboardCheck className="h-4 w-4 text-gold-deep" aria-hidden="true" />
                  Interview preparation checklist
                </p>
                <ul className="mt-3 space-y-2">
                  {analysis.interviewChecklist.map((item, index) => (
                    <li key={item}>
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 transition hover:bg-ivory/70">
                        <input
                          type="checkbox"
                          checked={Boolean(checked[index])}
                          onChange={(event) => setChecked((current) => ({ ...current, [index]: event.target.checked }))}
                          className="mt-0.5 h-3.5 w-3.5 accent-[#B08F4C]"
                        />
                        <span className={cn('text-[12px] leading-relaxed', checked[index] ? 'text-muted line-through' : 'text-ink-soft')}>
                          {item}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </Card>

              {analysis.relevantProjects.length > 0 && (
                <Card className="p-5">
                  <p className="text-[12.5px] font-semibold text-ink">Projects to highlight or build</p>
                  <ul className="mt-3 space-y-2">
                    {analysis.relevantProjects.map((project) => (
                      <li key={project} className="flex gap-2 text-[12px] leading-relaxed text-ink-soft">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                        {project}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              {analysis.plan.length > 0 && (
                <Card className="p-5">
                  <p className="text-[12.5px] font-semibold text-ink">Your closing plan</p>
                  <ol className="mt-4 space-y-4 border-l border-ink/10 pl-5">
                    {analysis.plan.map((step) => (
                      <li key={`${step.week}-${step.focus}`} className="relative">
                        <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 border-card bg-gold" aria-hidden="true" />
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-gold-deep">{step.week}</p>
                        <p className="mt-0.5 text-[12.5px] font-semibold text-ink">{step.focus}</p>
                        <ul className="mt-1.5 space-y-1">
                          {step.actions.map((action) => (
                            <li key={action} className="flex gap-2 text-[11.5px] leading-relaxed text-muted">
                              <span className="mt-1.5 h-0.5 w-2 shrink-0 bg-ink/20" aria-hidden="true" />
                              {action}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ol>
                </Card>
              )}

              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <AiDisclaimer className="text-amber-900/80" />
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  )
}
