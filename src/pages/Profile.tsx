import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, KeyRound, LogOut, Plus, ShieldCheck, UserRound, X } from 'lucide-react'
import { PageHeader } from '../components/AppShell'
import { Badge, Button, Card, Field, Input, ProgressBar, Select, Textarea, useToast } from '../components/ui'
import { EDUCATION_LEVELS, EXPERIENCE_LEVELS, SKILL_SUGGESTIONS, TIMELINES } from '../data/careers'
import { api, errorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import { initials } from '../lib/utils'

export default function ProfilePage() {
  const { user, profile, setProfile, signOut } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [education, setEducation] = useState(profile?.education ?? '')
  const [experience, setExperience] = useState(profile?.experience ?? '')
  const [targetRole, setTargetRole] = useState(profile?.targetRole ?? '')
  const [skills, setSkills] = useState<string[]>(profile?.skills ?? [])
  const [hours, setHours] = useState(profile?.hoursPerWeek || 8)
  const [timeline, setTimeline] = useState(profile?.timeline || '6 months')
  const [goals, setGoals] = useState(profile?.goals ?? '')
  const [customSkill, setCustomSkill] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [changing, setChanging] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const suggestions = SKILL_SUGGESTIONS[targetRole] ?? []

  function toggleSkill(skill: string) {
    setSkills((current) => (current.includes(skill) ? current.filter((item) => item !== skill) : [...current, skill]))
  }

  function addSkill() {
    const value = customSkill.trim()
    if (!value) return
    if (!skills.some((skill) => skill.toLowerCase() === value.toLowerCase())) setSkills((current) => [...current, value])
    setCustomSkill('')
  }

  async function save() {
    setError(null)
    if (!targetRole.trim()) return setError('Set the career you are working towards.')
    if (skills.length === 0) return setError('Add at least one skill.')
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
      toast('Profile updated.', 'success')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  async function changePassword() {
    setPasswordError(null)
    setChanging(true)
    try {
      await api.changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      toast('Password changed. Other sessions were signed out.', 'success')
    } catch (caught) {
      setPasswordError(errorMessage(caught))
    } finally {
      setChanging(false)
    }
  }

  async function handleSignOut() {
    await signOut()
    navigate('/')
  }

  return (
    <div>
      <PageHeader
        eyebrow="Your profile"
        title="The inputs that shape your roadmap."
        description="Keep this current. Every AI feature uses it to calibrate depth, pace and suggestions."
      />

      <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <Card className="p-6">
          <div className="flex items-center gap-2">
            <UserRound className="h-4 w-4 text-gold-deep" aria-hidden="true" />
            <h2 className="text-[14px] font-semibold text-ink">Career profile</h2>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Education level" htmlFor="education">
              <Select id="education" value={education} onChange={(event) => setEducation(event.target.value)}>
                <option value="">Select…</option>
                {EDUCATION_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Experience" htmlFor="experience">
              <Select id="experience" value={experience} onChange={(event) => setExperience(event.target.value)}>
                <option value="">Select…</option>
                {EXPERIENCE_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Target career" htmlFor="target" className="sm:col-span-2">
              <Input id="target" value={targetRole} onChange={(event) => setTargetRole(event.target.value)} />
            </Field>
          </div>

          <div className="mt-5">
            <p className="label mb-2">Skills</p>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set([...skills, ...suggestions])).map((skill) => {
                const active = skills.some((item) => item.toLowerCase() === skill.toLowerCase())
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    aria-pressed={active}
                    className={
                      active
                        ? 'inline-flex items-center gap-1 rounded-full border border-gold/50 bg-gold/[0.12] px-3 py-1.5 text-[12px] font-medium text-ink'
                        : 'inline-flex items-center gap-1 rounded-full border border-ink/15 bg-white px-3 py-1.5 text-[12px] font-medium text-ink-soft hover:border-ink/25'
                    }
                  >
                    {active && <Check className="h-3 w-3 text-gold-deep" aria-hidden="true" />}
                    {skill}
                    {active && <X className="h-3 w-3 opacity-50" aria-hidden="true" />}
                  </button>
                )
              })}
            </div>
            <div className="mt-3 flex gap-2">
              <Input
                value={customSkill}
                onChange={(event) => setCustomSkill(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    addSkill()
                  }
                }}
                placeholder="Add another skill"
                aria-label="Add another skill"
              />
              <Button variant="secondary" onClick={addSkill} aria-label="Add skill">
                <Plus className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            {profile?.skills.length ? (
              <p className="mt-2 text-[11px] text-muted">{profile.skills.length} skills currently saved.</p>
            ) : null}
          </div>

          <div className="mt-5 rounded-xl border border-ink/[0.08] bg-ivory/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-semibold text-ink">Study hours per week</p>
              <span className="font-display text-lg text-ink">{hours}</span>
            </div>
            <input
              type="range"
              min={2}
              max={40}
              value={hours}
              onChange={(event) => setHours(Number(event.target.value))}
              className="mt-3 w-full accent-[#B08F4C]"
              aria-label="Study hours per week"
            />
            <ProgressBar value={(hours / 40) * 100} className="mt-2" />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Timeline" htmlFor="timeline">
              <Select id="timeline" value={timeline} onChange={(event) => setTimeline(event.target.value)}>
                {TIMELINES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Career goal" htmlFor="goals">
              <Textarea id="goals" value={goals} onChange={(event) => setGoals(event.target.value)} rows={2} />
            </Field>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-700" role="alert">
              {error}
            </div>
          )}

          <Button className="mt-5" onClick={save} loading={saving}>
            Save profile
          </Button>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-ink text-[13px] font-semibold text-ivory">
                {initials(user?.name ?? 'CC')}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold text-ink">{user?.name}</p>
                <p className="truncate text-[11.5px] text-muted">{user?.email}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <Badge tone="gold">{profile?.targetRole || 'No target role'}</Badge>
              <Badge tone="neutral">{profile?.experience || 'Experience not set'}</Badge>
            </div>
            <Button variant="secondary" className="mt-4 w-full" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-gold-deep" aria-hidden="true" />
              <h2 className="text-[13.5px] font-semibold text-ink">Password</h2>
            </div>
            <div className="mt-4 space-y-3">
              <Field label="Current password" htmlFor="current">
                <Input
                  id="current"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </Field>
              <Field label="New password" htmlFor="next" hint="8+ characters with a letter and a number.">
                <Input
                  id="next"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </Field>
              {passwordError && (
                <p className="text-[11.5px] font-medium text-rose-700" role="alert">
                  {passwordError}
                </p>
              )}
              <Button
                variant="secondary"
                onClick={changePassword}
                loading={changing}
                disabled={!currentPassword || newPassword.length < 8}
                className="w-full"
              >
                Update password
              </Button>
            </div>
          </Card>

          <Card className="p-5">
            <p className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
              <ShieldCheck className="h-4 w-4 text-gold-deep" aria-hidden="true" />
              Your data
            </p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              Resumes, analyses, roadmaps and interview feedback are scoped to your account and never shown to other users. AI
              features run server-side, so your OpenRouter key never reaches the browser.
            </p>
          </Card>
        </div>
      </div>
    </div>
  )
}
