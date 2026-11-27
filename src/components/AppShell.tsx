import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Briefcase,
  FileSearch,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
  Route,
  Sparkles,
  Target,
  UserRound,
  X,
} from 'lucide-react'
import { Logo } from './Logo'
import { useAuth } from '../lib/auth'
import { cn, initials } from '../lib/utils'

const NAV = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/resume', label: 'Resume analyzer', icon: FileSearch },
  { to: '/app/match', label: 'Job matcher', icon: Target },
  { to: '/app/roadmap', label: 'Career roadmap', icon: Route },
  { to: '/app/projects', label: 'Projects', icon: FolderKanban },
  { to: '/app/interview', label: 'Mock interview', icon: MessagesSquare },
  { to: '/app/applications', label: 'Applications', icon: Briefcase },
  { to: '/app/profile', label: 'Profile', icon: UserRound },
]

export function AppShell() {
  const { user, profile, health, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  async function handleSignOut() {
    await signOut()
    navigate('/')
  }

  const navigation = (
    <nav className="mt-7 flex-1 space-y-1" aria-label="Workspace">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn(
              'group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-[13.5px] font-medium transition-all duration-200',
              isActive
                ? 'border-ink/[0.07] bg-card text-ink shadow-soft'
                : 'border-transparent text-ink-soft hover:bg-white/70 hover:text-ink',
            )
          }
        >
          {({ isActive }) => (
            <>
              <item.icon className={cn('h-[17px] w-[17px] transition', isActive ? 'text-gold-deep' : 'text-muted')} aria-hidden="true" />
              <span>{item.label}</span>
              {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen bg-ivory">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[252px] flex-col border-r border-ink/[0.07] bg-ivory/85 px-4 py-6 backdrop-blur-xl lg:flex">
        <div className="px-2">
          <Logo />
        </div>
        {navigation}

        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-ink/[0.07] bg-card/70 p-3">
            <div className="flex items-center gap-2">
              <span
                className={cn('h-1.5 w-1.5 rounded-full', health?.aiConfigured ? 'bg-emerald-500' : 'bg-amber-400')}
                aria-hidden="true"
              />
              <p className="text-[11px] font-semibold text-ink-soft">
                {health?.aiConfigured ? 'AI connected' : 'AI not configured'}
              </p>
            </div>
            <p className="mt-1 truncate text-[10.5px] text-muted">
              {health?.aiConfigured ? `Model · ${health.model}` : 'Add an OpenRouter key to enable AI'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-ink/[0.07] bg-card p-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-semibold text-ivory">
              {initials(user?.name ?? 'CC')}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-semibold text-ink">{user?.name}</p>
              <p className="truncate text-[10.5px] text-muted">{profile?.targetRole || user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-lg p-1.5 text-muted transition hover:bg-ink/5 hover:text-ink"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-ink/[0.07] bg-ivory/90 px-4 backdrop-blur-xl lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg border border-ink/10 bg-card p-2 text-ink"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-ink/30 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden="true" />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -320 }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              className="relative flex h-full w-[272px] flex-col border-r border-ink/[0.07] bg-ivory px-4 py-5"
            >
              <div className="flex items-center justify-between pl-2">
                <Logo />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-2 text-muted hover:bg-ink/5"
                  aria-label="Close navigation"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {navigation}
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-4 flex items-center gap-3 rounded-xl border border-ink/[0.07] bg-card px-3 py-2.5 text-[13px] font-medium text-ink-soft"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="lg:pl-[252px]">
        {health && !health.aiConfigured && (
          <div className="border-b border-amber-200/70 bg-amber-50/80 px-4 py-2 text-center text-[11.5px] font-medium text-amber-900">
            AI features are not configured on this deployment. Add <code className="rounded bg-white px-1">OPENROUTER_API_KEY</code>{' '}
            to your server secrets to activate them.
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-7 sm:px-8 sm:pt-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        {eyebrow && (
          <p className="mb-2 flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold-deep">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {eyebrow}
          </p>
        )}
        <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight text-ink">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap gap-2">{action}</div>}
    </div>
  )
}

export function AiDisclaimer({ className }: { className?: string }) {
  return (
    <p className={cn('text-[11px] leading-relaxed text-muted', className)}>
      AI output is an estimate for guidance only. It does not guarantee employment, interviews or ATS success.
    </p>
  )
}

export function BackToApp() {
  return (
    <Link to="/app" className="text-[12.5px] font-semibold text-ink-soft hover:text-ink">
      Back to dashboard
    </Link>
  )
}
