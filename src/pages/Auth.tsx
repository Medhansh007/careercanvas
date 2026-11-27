import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Copy, KeyRound, ShieldCheck, Sparkles } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Button, Field, Input, Modal, useToast } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import { cn } from '../lib/utils'

type Mode = 'signin' | 'signup'

export default function Auth({ mode }: { mode: Mode }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { user, profile, loading, refresh } = useAuth()
  const toast = useToast()

  const [tab, setTab] = useState<Mode>(mode)
  const [resetMode, setResetMode] = useState(params.get('reset') === '1')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [issuedCode, setIssuedCode] = useState<string | null>(null)

  useEffect(() => {
    setTab(mode)
  }, [mode])

  useEffect(() => {
    if (loading || !user) return
    navigate(profile?.onboarded ? '/app' : '/onboarding', { replace: true })
  }, [loading, user, profile, navigate])

  function validate(): boolean {
    const errors: Record<string, string> = {}
    if (tab === 'signup' && name.trim().length < 2) errors.name = 'Please enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(email.trim())) errors.email = 'Enter a valid email address.'
    if (resetMode) {
      if (recoveryCode.replace(/[^a-zA-Z0-9]/g, '').length < 12) errors.recoveryCode = 'Enter the 16-character recovery code.'
    }
    if (password.length < 8) errors.password = 'Use at least 8 characters.'
    else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) errors.password = 'Include at least one letter and one number.'
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!validate()) return
    setSubmitting(true)
    try {
      if (resetMode) {
        await api.resetPassword({ email: email.trim(), recoveryCode, password })
        toast('Password updated. You are signed in.', 'success')
        await refresh()
        // Protected routes send not-yet-onboarded users to onboarding.
        navigate('/app')
        return
      }

      if (tab === 'signup') {
        const result = await api.signup({ name: name.trim(), email: email.trim(), password })
        setIssuedCode(result.recoveryCode)
      } else {
        const result = await api.login({ email: email.trim(), password })
        await refresh()
        navigate(result.profile?.onboarded ? '/app' : '/onboarding', { replace: true })
      }
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  async function finishSignup() {
    setIssuedCode(null)
    await refresh()
    navigate('/onboarding', { replace: true })
  }

  async function copyCode() {
    if (!issuedCode) return
    try {
      await navigator.clipboard.writeText(issuedCode)
      toast('Recovery code copied.', 'success')
    } catch {
      toast('Copy failed — write the code down manually.', 'error')
    }
  }

  return (
    <div className="relative min-h-screen bg-ivory">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="aurora -left-24 top-10 h-80 w-80 bg-powder animate-drift" />
        <div className="aurora -right-20 bottom-0 h-72 w-72 bg-gold/25" />
      </div>

      <div className="relative mx-auto grid min-h-screen max-w-6xl lg:grid-cols-2">
        {/* Editorial panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden border-r border-ink/[0.07] bg-beige/50 px-12 py-10 lg:flex">
          <Logo />
          <div className="max-w-sm">
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="eyebrow text-gold-deep"
            >
              Design your future
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.06 }}
              className="mt-5 text-[2.6rem] leading-[1.04] text-ink"
            >
              A quiet place to
              <br />
              plan a louder career.
            </motion.h2>
            <p className="mt-5 text-[14px] leading-relaxed text-muted">
              CareerCanvas turns your resume, skills and ambitions into a roadmap you can actually follow — with AI feedback at
              every step.
            </p>

            <ul className="mt-8 space-y-3">
              {[
                'Honest resume scoring with concrete rewrites',
                'Job descriptions matched against your real skills',
                'Five-stage roadmaps sized to your weekly hours',
                'Mock interviews with scored answer feedback',
              ].map((item, index) => (
                <motion.li
                  key={item}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + index * 0.08, duration: 0.5 }}
                  className="flex items-start gap-2.5 text-[13px] text-ink-soft"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden="true" />
                  {item}
                </motion.li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-muted">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Passwords are hashed with PBKDF2. You only ever see your own data.
          </div>
        </div>

        {/* Form panel */}
        <div className="flex flex-col justify-center px-5 py-12 sm:px-10">
          <div className="mx-auto w-full max-w-[420px]">
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <Logo />
              <Link to="/" className="text-[12px] font-medium text-muted hover:text-ink">
                Home
              </Link>
            </div>

            <Link
              to="/"
              className="mb-8 hidden items-center gap-1.5 text-[12px] font-medium text-muted transition hover:text-ink lg:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to home
            </Link>

            <h1 className="text-[2rem] leading-tight text-ink">
              {resetMode ? 'Reset your password' : tab === 'signin' ? 'Welcome back.' : 'Create your canvas.'}
            </h1>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
              {resetMode
                ? 'Use the 16-character recovery code you saved when you signed up.'
                : tab === 'signin'
                  ? 'Sign in to pick up where your roadmap left off.'
                  : 'Two minutes to a profile, then your first roadmap.'}
            </p>

            {!resetMode && (
              <div className="mt-7 inline-flex rounded-xl border border-ink/10 bg-beige/60 p-1" role="tablist">
                {(['signin', 'signup'] as Mode[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={tab === value}
                    onClick={() => {
                      setTab(value)
                      setError(null)
                      setFieldErrors({})
                      navigate(value === 'signin' ? '/signin' : '/signup', { replace: true })
                    }}
                    className={cn(
                      'relative rounded-lg px-4 py-1.5 text-[12.5px] font-semibold transition',
                      tab === value ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink-soft',
                    )}
                  >
                    {value === 'signin' ? 'Sign in' : 'Create account'}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              {!resetMode && tab === 'signup' && (
                <Field label="Full name" htmlFor="name" error={fieldErrors.name}>
                  <Input
                    id="name"
                    name="name"
                    autoComplete="name"
                    placeholder="Aarav Sharma"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    aria-invalid={Boolean(fieldErrors.name)}
                  />
                </Field>
              )}

              <Field label="Email" htmlFor="email" error={fieldErrors.email}>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.email)}
                />
              </Field>

              {resetMode && (
                <Field
                  label="Recovery code"
                  htmlFor="recovery"
                  hint="Format: XXXX-XXXX-XXXX-XXXX"
                  error={fieldErrors.recoveryCode}
                >
                  <Input
                    id="recovery"
                    name="recovery"
                    autoComplete="one-time-code"
                    placeholder="XXXX-XXXX-XXXX-XXXX"
                    value={recoveryCode}
                    onChange={(event) => setRecoveryCode(event.target.value.toUpperCase())}
                    className="font-mono tracking-wider"
                    aria-invalid={Boolean(fieldErrors.recoveryCode)}
                  />
                </Field>
              )}

              <Field
                label={resetMode ? 'New password' : 'Password'}
                htmlFor="password"
                hint={tab === 'signup' || resetMode ? 'At least 8 characters, including a number.' : undefined}
                error={fieldErrors.password}
              >
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete={tab === 'signin' && !resetMode ? 'current-password' : 'new-password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.password)}
                />
              </Field>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700" role="alert">
                  {error}
                </div>
              )}

              <Button type="submit" size="lg" className="w-full" loading={submitting}>
                {resetMode ? 'Update password' : tab === 'signin' ? 'Sign in' : 'Create my account'}
                {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </Button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[12px]">
              <button
                type="button"
                onClick={() => {
                  setResetMode((value) => !value)
                  setError(null)
                  setFieldErrors({})
                }}
                className="inline-flex items-center gap-1.5 font-medium text-muted transition hover:text-ink"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                {resetMode ? 'Back to sign in' : 'Forgot password?'}
              </button>
              <p className="text-muted">
                {tab === 'signin' ? 'New here?' : 'Already have an account?'}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(false)
                    const next = tab === 'signin' ? 'signup' : 'signin'
                    setTab(next)
                    navigate(next === 'signin' ? '/signin' : '/signup', { replace: true })
                  }}
                  className="font-semibold text-ink hover:text-gold-deep"
                >
                  {tab === 'signin' ? 'Create an account' : 'Sign in'}
                </button>
              </p>
            </div>

            <p className="mt-8 flex items-start gap-2 text-[11px] leading-relaxed text-muted">
              <Sparkles className="mt-px h-3.5 w-3.5 shrink-0 text-gold-deep" aria-hidden="true" />
              CareerCanvas uses AI to estimate resume strength and generate guidance. Treat scores as directional, not
              definitive.
            </p>
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(issuedCode)}
        onClose={finishSignup}
        title="Save your recovery code"
        description="This is the only way to reset your password — we never email it. Store it somewhere safe before continuing."
        footer={
          <>
            <Button variant="secondary" onClick={copyCode}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copy code
            </Button>
            <Button onClick={finishSignup}>
              I saved it — continue
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </>
        }
      >
        <div className="rounded-xl border border-gold/40 bg-gold/[0.08] px-4 py-5 text-center">
          <p className="font-mono text-[20px] font-semibold tracking-[0.18em] text-ink">{issuedCode}</p>
        </div>
        <p className="mt-4 text-[12px] leading-relaxed text-muted">
          If you close this without saving it, you will not be able to recover the account yourself. You can still change your
          password from your profile while signed in.
        </p>
      </Modal>
    </div>
  )
}
