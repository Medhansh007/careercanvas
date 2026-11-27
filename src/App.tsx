import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import Landing from './pages/Landing'
import Auth from './pages/Auth'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import ResumePage from './pages/Resume'
import Matcher from './pages/Matcher'
import RoadmapPage from './pages/Roadmap'
import Projects from './pages/Projects'
import Interview from './pages/Interview'
import Applications from './pages/Applications'
import ProfilePage from './pages/Profile'
import { AppShell } from './components/AppShell'
import { useAuth } from './lib/auth'
import { Button } from './components/ui'
import { Link } from 'react-router-dom'

function FullScreenLoader({ label = 'Loading your workspace…' }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-ivory">
      <Loader2 className="h-5 w-5 animate-spin text-gold-deep" aria-hidden="true" />
      <p className="text-[12.5px] text-muted">{label}</p>
    </div>
  )
}

function Protected({ children, allowIncomplete = false }: { children: ReactNode; allowIncomplete?: boolean }) {
  const { user, profile, loading } = useAuth()
  if (loading) return <FullScreenLoader />
  if (!user) return <Navigate to="/signin" replace />
  if (!allowIncomplete && (!profile || !profile.onboarded)) return <Navigate to="/onboarding" replace />
  return <>{children}</>
}

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ivory px-6 text-center">
      <p className="eyebrow text-gold-deep">404</p>
      <h1 className="text-3xl text-ink">This page is a blank canvas.</h1>
      <p className="max-w-sm text-[13.5px] text-muted">The page you were looking for does not exist or has moved.</p>
      <Link to="/">
        <Button>Back to home</Button>
      </Link>
    </div>
  )
}

export default function App() {
  const location = useLocation()

  return (
    <Routes location={location}>
      <Route path="/" element={<Landing />} />
      <Route path="/signin" element={<Auth mode="signin" />} />
      <Route path="/signup" element={<Auth mode="signup" />} />

      <Route
        path="/onboarding"
        element={
          <Protected allowIncomplete>
            <Onboarding />
          </Protected>
        }
      />

      <Route
        path="/app"
        element={
          <Protected>
            <AppShell />
          </Protected>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="resume" element={<ResumePage />} />
        <Route path="match" element={<Matcher />} />
        <Route path="roadmap" element={<RoadmapPage />} />
        <Route path="projects" element={<Projects />} />
        <Route path="interview" element={<Interview />} />
        <Route path="applications" element={<Applications />} />
        <Route path="profile" element={<ProfilePage />} />
        {/* Keep unknown workspace URLs inside the app instead of rendering an empty shell. */}
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
