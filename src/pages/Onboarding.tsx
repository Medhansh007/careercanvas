import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, GraduationCap, Plus, Sparkles, Target, Timer, X } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Badge, Button, Field, Input, ProgressBar, Select, Textarea, useToast } from '../components/ui'
import { CAREERS, EDUCATION_LEVELS, EXPERIENCE_LEVELS, SKILL_SUGGESTIONS, TIMELINES } from '../data/careers'
import { api, errorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import { cn } from '../lib/utils'

export default function Onboarding() {
  const { user, profile, setProfile } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

  const [step, setStep] = useState(0)
  const [education, setEducation] = useState(profile?.education || '')
  const [experience, setExperience] = useState(profile?.experience || '')
  const [targetRole, setTargetRole] = useState(profile?.targetRole || '')
  const [skills, setSkills] = useState<string[]>(profile?.skills ?? [])
  const [hours, setHours] = useState(profile?.hoursPerWeek || 8)
  const [timeline, setTimeline] = useState(profile?.timeline || '6 months')
  const [goals, setGoals] = useState(profile?.goals || '')
  const [customSkill, setCustomSkill] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const suggestions = useMemo(() => SKILL_SUGGESTIONS[targetRole] ?? [], [targetRole])

  function toggleSkill(skill: string) {
    setSkills((current) => (current.includes(skill) ? current.filter((item) => item !== skill) : [...current, skill]))
  }

  function addCustomSkill() {
    const value = customSkill.trim()
    if (!value) return
    if (skills.length >= 24) {
      toast('You can list up to 24 skills.', 'error')
      return
    }
    if (!skills.some((skill) => skill.toLowerCase() === value.toLowerCase())) {
      setSkills((current) => [...current, value])
    }
    setCustomSkill('')
  }

  function next() {
    setError(null)
    if (step === 0) {
      if (!education) return setError('Choose your highest level of education.')
      if (!experience) return setError('Choose your experience level so the roadmap is calibrated.')
    }
    if (step === 1) {
      if (!targetRole) return setError('Pick the career you are working towards.')
      if (skills.length === 0) return setError('Add at least one skill you already have — even “none” is a starting point.')
    }
    setStep((current) => Math.min(2, current + 1))
  }

  async function save() {
    setError(null)
    if (!targetRole || skills.length === 0) {
      setStep(1)
      return setError('Pick a target career and at least one skill.')
    }
    setSaving(true)
    try {
      const result = await api.updateProfile({
        education,
        experience,
        targetRole,
        skills,
        hoursPerWeek: hours,
        timeline,
        goals,
      })
      setProfile(result.profile)
      toast('Profile saved. Your workspace is ready.', 'success')
      navigate('/app', { replace: true })
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="relative min-h-screen bg-ivory px-4 py-8 sm:px-6">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="aurora -right-24 -top-16 h-80 w-80 bg-powder animate-drift" />
        <div className="aurora -left-24 bottom-0 h-72 w-72 bg-gold/20" />
      </div>

      <div className="relative mx-auto max-w-3xl">
        <div className="flex items-center justify-between">
          <Logo />
          <span className="text-[11.5px] font-medium text-muted">Two minutes · saved to your account</span>
        </div>

        <div className="mt-8 overflow-hidden rounded-3xl border border-ink/[0.08] bg-card shadow-lift">
          <div className="border-b border-ink/[0.07] bg-ivory/60 px-6 py-5 sm:px-8">
            <div className="flex items-center justify-between gap-4">
              <p className="eyebrow text-gold-deep">
                Step {step + 1} of 3 · {['Your starting point', 'Your direction', 'Your pace'][step]}
              </p>
              <Badge tone="neutral">{Math.round(((step + 1) / 3) * 100)}%</Badge>
            </div>
            <ProgressBar value={((step + 1) / 3) * 100} className="mt-3" />
          </div>

          <div className="px-6 py-8 sm:px-8">
            <h1 className="text-[1.7rem] leading-tight text-ink">
              {step === 0 && `Welcome, ${user?.name.split(' ')[0] ?? 'there'}. Where are you today?`}
              {step === 1 && 'Where do you want to go?'}
              {step === 2 && 'How much time can you give this?'}
            </h1>
            <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-muted">
              {step === 0 && 'This calibrates the depth of your roadmap — nothing here is permanent, you can edit it later.'}
              {step === 1 && 'Pick one direction. CareerCanvas will build the path and you can explore other tracks anytime.'}
              {step === 2 && 'Realistic hours beat ambitious ones. The roadmap is sized to what you can actually sustain.'}
            </p>

            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="mt-8"
              >
                {step === 0 && (
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Education level" htmlFor="education" hint="Where you are in formal education.">
                      <Select id="education" value={education} onChange={(event) => setEducation(event.target.value)}>
                        <option value="">Select…</option>
                        {EDUCATION_LEVELS.map((level) => (
                          <option key={level} value={level}>
                            {level}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Experience level" htmlFor="experience" hint="Professional or hands-on experience.">
                      <Select id="experience" value={experience} onChange={(event) => setExperience(event.target.value)}>
                        <option value="">Select…</option>
                        {EXPERIENCE_LEVELS.map((level) => (
                          <option key={level} value={level}>
                            {level}
                          </option>
                        ))}
                      </Select>
                    </Field>

                    <div className="sm:col-span-2 rounded-xl border border-sky/50 bg-powder/40 p-4">
                      <p className="flex items-center gap-2 text-[12px] font-semibold text-ink-soft">
                        <GraduationCap className="h-4 w-4 text-gold-deep" aria-hidden="true" />
                        No experience yet? That is a valid starting point.
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-muted">
                        Most roadmaps begin with fundamentals and a first small project — not with years of experience.
                      </p>
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-6">
                    <div>
                      <p className="label mb-2">Target career</p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {CAREERS.map((career) => {
                          const active = targetRole === career.title
                          return (
                            <button
                              key={career.slug}
                              type="button"
                              onClick={() => setTargetRole(career.title)}
                              aria-pressed={active}
                              className={cn(
                                'flex items-start gap-3 rounded-xl border p-3.5 text-left transition',
                                active
                                  ? 'border-gold/50 bg-gold/[0.07] shadow-soft'
                                  : 'border-ink/[0.08] hover:border-ink/20 hover:bg-ivory/70',
                              )}
                            >
                              <span
                                className={cn(
                                  'grid h-9 w-9 shrink-0 place-items-center rounded-lg border',
                                  active ? 'border-gold/40 bg-card text-gold-deep' : 'border-ink/[0.07] bg-ivory text-ink-soft',
                                )}
                              >
                                <career.icon className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <span>
                                <span className="block text-[13px] font-semibold text-ink">{career.title}</span>
                                <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">{career.blurb}</span>
                              </span>
                              {active && <Check className="ml-auto mt-1 h-4 w-4 shrink-0 text-gold-deep" aria-hidden="true" />}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="label mb-1.5">Skills you already have</p>
                      <p className="mb-3 text-[11.5px] text-muted">
                        Select all that apply, including ones you would call beginner level.
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {Array.from(new Set([...skills, ...suggestions, ...(targetRole ? [] : ['Problem solving', 'Communication'])])).map(
                          (skill) => {
                            const active = skills.some((item) => item.toLowerCase() === skill.toLowerCase())
                            return (
                              <button
                                key={skill}
                                type="button"
                                onClick={() => toggleSkill(skill)}
                                aria-pressed={active}
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-medium transition',
                                  active
                                    ? 'border-gold/50 bg-gold/[0.12] text-ink'
                                    : 'border-ink/15 bg-white text-ink-soft hover:border-ink/25',
                                )}
                              >
                                {active && <Check className="h-3 w-3 text-gold-deep" aria-hidden="true" />}
                                {skill}
                              </button>
                            )
                          },
                        )}
                      </div>

                      <div className="mt-4 flex gap-2">
                        <Input
                          placeholder="Add your own skill"
                          value={customSkill}
                          onChange={(event) => setCustomSkill(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault()
                              addCustomSkill()
                            }
                          }}
                          aria-label="Add a custom skill"
                        />
                        <Button variant="secondary" onClick={addCustomSkill} aria-label="Add skill">
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>

                      {skills.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {skills.map((skill) => (
                            <span key={skill} className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[11px] font-medium text-ivory">
                              {skill}
                              <button
                                type="button"
                                onClick={() => toggleSkill(skill)}
                                aria-label={`Remove ${skill}`}
                                className="rounded-full p-0.5 hover:bg-white/20"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-6">
                    <div className="rounded-xl border border-ink/[0.08] bg-ivory/60 p-5">
                      <div className="flex items-center justify-between">
                        <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                          <Timer className="h-4 w-4 text-gold-deep" aria-hidden="true" />
                          Study hours per week
                        </p>
                        <span className="font-display text-xl text-ink">
                          {hours}
                          <span className="ml-1 text-[11px] font-sans font-medium text-muted">hrs</span>
                        </span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={40}
                        step={1}
                        value={hours}
                        onChange={(event) => setHours(Number(event.target.value))}
                        className="mt-4 w-full accent-[#B08F4C]"
                        aria-label="Study hours per week"
                      />
                      <div className="mt-1 flex justify-between text-[10.5px] text-muted">
                        <span>2 hrs · slow burn</span>
                        <span>40 hrs · full-time</span>
                      </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field label="Desired timeline" htmlFor="timeline" hint="When you would like to be job-ready.">
                        <Select id="timeline" value={timeline} onChange={(event) => setTimeline(event.target.value)}>
                          {TIMELINES.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <div className="rounded-xl border border-gold/30 bg-gold/[0.07] p-4">
                        <p className="text-[11.5px] font-semibold text-gold-deep">
                          {Math.round((hours * 4 * Number.parseInt(timeline, 10) || hours * 24) )} focus hours planned
                        </p>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">
                          Based on {hours} hrs/week for {timeline}. Adjust either value to see the plan change.
                        </p>
                      </div>
                    </div>

                    <Field
                      label="What does success look like?"
                      htmlFor="goals"
                      hint="Optional, but the AI uses this to prioritise your roadmap."
                    >
                      <Textarea
                        id="goals"
                        placeholder="e.g. Land a junior data analyst role in Bengaluru within 6 months, ideally in fintech."
                        value={goals}
                        onChange={(event) => setGoals(event.target.value)}
                        rows={3}
                      />
                    </Field>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            {error && (
              <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700" role="alert">
                {error}
              </div>
            )}

            <div className="mt-8 flex items-center justify-between gap-3 border-t border-ink/[0.07] pt-6">
              <Button
                variant="ghost"
                onClick={() => setStep((current) => Math.max(0, current - 1))}
                disabled={step === 0}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>

              {step < 2 ? (
                <Button onClick={next}>
                  Continue
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button onClick={save} loading={saving}>
                  {!saving && <Sparkles className="h-4 w-4" aria-hidden="true" />}
                  Finish and open dashboard
                </Button>
              )}
            </div>
          </div>
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 text-[11px] text-muted">
          <Target className="h-3.5 w-3.5" aria-hidden="true" />
          You can change every answer later from your profile.
        </p>
      </div>
    </div>
  )
}
