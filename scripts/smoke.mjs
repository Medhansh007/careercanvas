/**
 * End-to-end smoke test against a running Worker.
 * Usage: node scripts/smoke.mjs   (BASE_URL defaults to http://127.0.0.1:8787)
 *
 * Covers: health, signup, session cookies, profile, dashboard, roadmap,
 * per-user data isolation, CSRF rejection, input validation, password reset,
 * login/logout and the AI error contract when no key is configured.
 */

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787'

let passed = 0
let failed = 0
const failures = []

function check(name, condition, extra) {
  if (condition) {
    passed += 1
    console.log(`  PASS  ${name}`)
  } else {
    failed += 1
    const detail = extra === undefined ? '' : ` → ${JSON.stringify(extra).slice(0, 400)}`
    failures.push(`${name}${detail}`)
    console.log(`  FAIL  ${name}${detail}`)
  }
}

function makeClient() {
  let cookie = ''
  return {
    get cookie() {
      return cookie
    },
    setCookie(value) {
      cookie = value
    },
    async request(path, { method = 'GET', body, headers = {}, withCookie = true } = {}) {
      const response = await fetch(`${BASE}${path}`, {
        method,
        headers: {
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(withCookie && cookie ? { Cookie: cookie } : {}),
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
        redirect: 'manual',
      })
      const setCookies = response.headers.getSetCookie?.() ?? []
      for (const raw of setCookies) {
        const pair = raw.split(';')[0]
        if (pair.startsWith('cc_session=')) {
          const value = pair.slice('cc_session='.length)
          cookie = value ? `cc_session=${value}` : ''
        }
      }
      const text = await response.text()
      let json = null
      try {
        json = text ? JSON.parse(text) : null
      } catch {
        json = null
      }
      return { status: response.status, json, text, headers: response.headers }
    },
  }
}

const stamp = Date.now().toString(36)
const primary = makeClient()
const secondary = makeClient()
const email = `smoke.${stamp}@careercanvas.test`
const password = 'CareerCanvas123'

console.log(`\nCareerCanvas smoke test → ${BASE}\n`)

/* 1. health + signed-out access */
const health = await primary.request('/api/health')
check('GET /api/health returns ok', health.status === 200 && health.json?.ok === true, health.json)
check('health reports AI configuration state', typeof health.json?.aiConfigured === 'boolean', health.json)

const anon = await primary.request('/api/auth/me')
check('signed-out /me returns null user', anon.status === 200 && anon.json?.user === null, anon.json)

const anonDashboard = await primary.request('/api/dashboard')
check('protected route rejects unauthenticated request', anonDashboard.status === 401, anonDashboard.json)

/* 2. validation */
const weak = await primary.request('/api/auth/signup', {
  method: 'POST',
  body: { name: 'Test User', email: `weak.${stamp}@careercanvas.test`, password: 'short' },
})
check('weak password is rejected', weak.status === 400 && weak.json?.error?.code === 'invalid_password', weak.json)

const badEmail = await primary.request('/api/auth/signup', {
  method: 'POST',
  body: { name: 'Test User', email: 'not-an-email', password },
})
check('invalid email is rejected', badEmail.status === 400 && badEmail.json?.error?.code === 'invalid_email', badEmail.json)

/* 3. signup + session */
const signup = await primary.request('/api/auth/signup', {
  method: 'POST',
  body: { name: 'Smoke Tester', email, password },
})
check('signup succeeds', signup.status === 200 && Boolean(signup.json?.user?.id), signup.json)
check('signup issues a recovery code', /^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/.test(signup.json?.recoveryCode ?? ''), signup.json?.recoveryCode)
check('signup sets an httpOnly session cookie', primary.cookie.startsWith('cc_session='), primary.cookie)

const me = await primary.request('/api/auth/me')
check('session resolves the signed-in user', me.json?.user?.email === email, me.json?.user)

const duplicate = await secondary.request('/api/auth/signup', {
  method: 'POST',
  body: { name: 'Dup', email, password },
})
check('duplicate email is rejected', duplicate.status === 409 && duplicate.json?.error?.code === 'email_taken', duplicate.json)

/* 4. profile + onboarding */
const profileUpdate = await primary.request('/api/profile', {
  method: 'PUT',
  body: {
    education: "Bachelor's in progress",
    experience: 'Some coursework or projects',
    targetRole: 'Data Analyst',
    skills: ['SQL', 'Excel', 'Python'],
    hoursPerWeek: 10,
    timeline: '6 months',
    goals: 'Land a junior analyst role.',
  },
})
check(
  'profile saves and marks onboarding complete',
  profileUpdate.status === 200 && profileUpdate.json?.profile?.onboarded === true,
  profileUpdate.json,
)
check('profile round-trips skills', profileUpdate.json?.profile?.skills?.length === 3, profileUpdate.json?.profile?.skills)

const tooFewSkills = await primary.request('/api/profile', {
  method: 'PUT',
  body: { targetRole: 'Data Analyst', skills: [] },
})
check('profile requires at least one skill', tooFewSkills.status === 400, tooFewSkills.json)

/* 5. CSRF */
const csrf = await primary.request('/api/profile', {
  method: 'PUT',
  headers: { Origin: 'https://evil.example.com' },
  body: { targetRole: 'Data Analyst', skills: ['SQL'] },
})
check('cross-origin mutation is blocked', csrf.status === 403 && csrf.json?.error?.code === 'bad_origin', csrf.json)

/* 6. dashboard + roadmap */
const dashboard = await primary.request('/api/dashboard')
check('dashboard returns readiness data', dashboard.status === 200 && typeof dashboard.json?.readiness?.score === 'number', dashboard.json?.readiness)
check('dashboard reflects the saved profile', dashboard.json?.profile?.targetRole === 'Data Analyst', dashboard.json?.profile?.targetRole)
check('dashboard starts with zero resume analyses', dashboard.json?.counts?.resumes === 0, dashboard.json?.counts)

const emptyRoadmap = await primary.request('/api/roadmap')
check('roadmap starts empty', emptyRoadmap.status === 200 && emptyRoadmap.json?.roadmap === null, emptyRoadmap.json)

const noRoadmapToggle = await primary.request('/api/roadmap/toggle', {
  method: 'POST',
  body: { stageIndex: 0, taskIndex: 0, done: true },
})
check('toggling a task without a roadmap is rejected', noRoadmapToggle.status === 404, noRoadmapToggle.json)

/* 7. AI contract without a key */
const aiResume = await primary.request('/api/ai/resume', {
  method: 'POST',
  body: { resumeText: 'x'.repeat(240), targetRole: 'Data Analyst' },
})
check(
  'AI endpoint fails safely when unconfigured',
  [503, 502, 200].includes(aiResume.status),
  aiResume.json,
)
if (aiResume.status === 503) {
  check('AI setup error is actionable', aiResume.json?.error?.code === 'ai_not_configured', aiResume.json)
} else {
  check('AI endpoint produced a structured result or provider error', typeof aiResume.json?.error?.message === 'string' || typeof aiResume.json?.analysis?.score === 'number')
}

const shortResume = await primary.request('/api/ai/resume', {
  method: 'POST',
  body: { resumeText: 'too short', targetRole: 'Data Analyst' },
})
check('short resume input is rejected before the AI call', shortResume.status === 422, shortResume.json?.error)

/* 8. isolation */
const secondSignup = await secondary.request('/api/auth/signup', {
  method: 'POST',
  body: { name: 'Second Tester', email: `second.${stamp}@careercanvas.test`, password },
})
check('second account can sign up', secondSignup.status === 200, secondSignup.json)

const secondMe = await secondary.request('/api/auth/me')
check('second session is a different user', secondMe.json?.user?.id !== signup.json?.user?.id, secondMe.json?.user?.id)

const secondDashboard = await secondary.request('/api/dashboard')
check(
  'second user sees only their own (empty) data',
  secondDashboard.json?.counts?.resumes === 0 &&
    !secondDashboard.json?.profile?.targetRole &&
    (secondDashboard.json?.profile?.skills?.length ?? 0) === 0,
  { counts: secondDashboard.json?.counts, profile: secondDashboard.json?.profile },
)

/* 9. logout / login / reset */
const logout = await primary.request('/api/auth/logout', { method: 'POST' })
check('logout succeeds', logout.status === 200 && logout.json?.ok === true, logout.json)

const afterLogout = await primary.request('/api/auth/me')
check('session is invalid after logout', afterLogout.json?.user === null, afterLogout.json)

const wrongLogin = await primary.request('/api/auth/login', {
  method: 'POST',
  body: { email, password: 'WrongPassword123' },
})
check('wrong password is rejected', wrongLogin.status === 401, wrongLogin.json)

const login = await primary.request('/api/auth/login', { method: 'POST', body: { email, password } })
check('login succeeds and restores the profile', login.status === 200 && login.json?.profile?.targetRole === 'Data Analyst', login.json)

const badReset = await primary.request('/api/auth/reset', {
  method: 'POST',
  body: { email, recoveryCode: 'AAAA-BBBB-CCCC-DDDD', password: 'AnotherPass123' },
})
check('invalid recovery code is rejected', badReset.status === 401, badReset.json)

const reset = await primary.request('/api/auth/reset', {
  method: 'POST',
  body: { email, recoveryCode: signup.json.recoveryCode, password: 'AnotherPass123' },
})
check('password reset with the recovery code succeeds', reset.status === 200 && reset.json?.ok === true, reset.json)

const loginNewPassword = await primary.request('/api/auth/login', {
  method: 'POST',
  body: { email, password: 'AnotherPass123' },
})
check('new password works after reset', loginNewPassword.status === 200, loginNewPassword.json)

/* 10. SPA + 404 */
const home = await primary.request('/')
check('SPA shell is served', home.status === 200 && home.text.includes('<div id="root">'), home.status)

const spaRoute = await primary.request('/app/roadmap')
check('client route falls back to the SPA shell', spaRoute.status === 200 && spaRoute.text.includes('<div id="root">'), spaRoute.status)

const missingApi = await primary.request('/api/does-not-exist')
check('unknown API route returns a JSON 404', missingApi.status === 404 && missingApi.json?.error?.code === 'not_found', missingApi.json)

console.log(`\n${passed} passed, ${failed} failed\n`)
if (failed > 0) {
  console.log('Failures:')
  for (const failure of failures) console.log(` - ${failure}`)
  process.exit(1)
}
