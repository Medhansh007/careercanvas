# CareerCanvas

**Design Your Future. Build Your Potential.**

An AI career studio for students, graduates and career switchers: resume analysis, job-description
matching, personalised roadmaps, portfolio project ideas and mock interviews — in one calm workspace.

Live app: run it locally in two commands (below). It is also ready to deploy to Freebuff Sites.

---

## What is actually built

| Area | Status |
| --- | --- |
| Landing page with animated hero journey, feature grid, career explorer, sample roadmap | ✅ |
| Email/password auth (signup, login, logout, password reset, change password) | ✅ |
| Sessions: httpOnly cookies, SHA-256 token hashes, 30-day expiry, PBKDF2 password hashing | ✅ |
| Onboarding wizard (education, skills, target role, experience, hours, goals) | ✅ |
| Personal dashboard with readiness score, skill levels, history and AI insights | ✅ |
| AI resume analyzer (PDF upload or paste, scored review, rewritten bullets) | ✅ |
| AI job-description matcher (match %, gaps by priority, closing plan, checklist) | ✅ |
| AI career roadmap (5 stages, tasks, projects, curated free resources, task tracking) | ✅ |
| AI project recommender (beginner/intermediate/advanced, save to account) | ✅ |
| AI mock interview studio (4 categories, scored feedback, follow-ups, history) | ✅ |
| AI application studio (live discovery, tailored resume + cover letter, review/approve, tracker) | ✅ |
| Per-user data isolation on every query | ✅ |
| Usage limits: 60 AI generations/day per user, 4/minute per feature | ✅ |
| Responsive layout, reduced-motion support, keyboard-accessible dialogs and controls | ✅ |

AI calls run **only** in the backend Worker. The OpenRouter key never reaches the browser.

---

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, lucide-react
- **Backend:** Hono on Cloudflare Workers
- **Database:** Cloudflare D1 (SQLite) — schema self-bootstraps on first request
- **AI:** OpenRouter (`/api/v1/chat/completions`), JSON-structured responses, validated and normalised server-side
- **Hosting:** Freebuff Sites (Workers free tier) or any Workers + D1 host

---

## Run locally

Requires Node 20+.

```bash
cd careercanvas
npm install
npm run build          # builds the React app into dist/
npm run dev:worker     # serves dist/ + the API at http://127.0.0.1:8787
```

Open **http://127.0.0.1:8787**.

For UI work with hot reload, run the Worker and Vite side by side:

```bash
npm run dev:worker     # terminal 1 → API on :8787
npm run dev            # terminal 2 → UI on :5173 (proxies /api to :8787)
```

`npm run start` does build + bundle + `wrangler dev` in one go.

### Enable the AI features

AI features need one server-side key:

1. Create a free key at <https://openrouter.ai/keys>.
2. Copy the env template and add the key:

   ```bash
   cp .dev.vars.example .dev.vars
   # then set OPENROUTER_API_KEY=sk-or-...
   ```

3. Restart `npm run dev:worker`.

`OPENROUTER_MODEL` defaults to `baidu/ernie-5.5-flash-preview:free`. If that model is rate limited or unavailable, the worker automatically retries `google/gemma-4-31b-it:free`, then `particle-ai/particle-1:free`, then `nvidia/nemotron-3-ultra-550b-a55b:free`. Avoid the `openrouter/free` router: it can land on a reasoning model that spends the whole token budget thinking and returns no content, which surfaces as `ai_invalid_response`.

OpenRouter's free tier allows **50 free-model requests per day for the whole API key**. The in-app limit is 60 generations per user per day, so the key budget is the real ceiling until the account is topped up.
You can set a specific model instead, e.g. `nvidia/nemotron-3-ultra-550b-a55b:free`. Any model id
OpenRouter exposes works; a paid model requires credits on the OpenRouter account.

Without a key the app still runs: every page loads, auth and the database work, and AI screens show
a clear "AI is not configured" message with the exact fix. No fake results are ever returned.

Free OpenRouter models are rate limited by the provider (roughly 20 requests/minute and 50–1000
requests/day depending on account credits). When that happens the API returns a readable 429 with a
retry button in the UI.

---

## Deploy

The repository ships a prebuilt-Sites manifest at `deploy.json` (Worker bundle + static assets).

```bash
npm run build                 # dist/
npm run build:worker          # build/index.js
```

Then deploy to Freebuff Sites with `deploy.json` (preview or production), add a D1 binding named
`DB`, and set `OPENROUTER_API_KEY` in **Sites → Secrets** (never in the repo or client bundle).

Configuration that must exist in production:

| Setting | Value |
| --- | --- |
| D1 binding | `DB` |
| Secret | `OPENROUTER_API_KEY` |
| Variable (optional) | `OPENROUTER_MODEL` — defaults to `google/gemma-4-31b-it:free` |
| Variable (optional) | `APP_ORIGIN` — used for OpenRouter attribution headers |

`wrangler.jsonc` already contains the D1 binding for local development.

---

## Testing

With the Worker running:

```bash
npm run smoke        # end-to-end API journey
npm run typecheck    # client + worker TypeScript
```

`scripts/smoke.mjs` covers: health, validation, signup, session cookies, duplicate email, profile
save, CSRF rejection, dashboard aggregation, empty roadmap, task guard, AI error contract,
two-account isolation, logout, wrong password, login, password reset with recovery code, SPA
routing and JSON 404s.

---

## Application studio

The application studio turns a search into a tracked, reviewed application.

| Step | What happens |
| --- | --- |
| Discover | Live listings from **Remotive, Arbeitnow, Jobicy and Himalayas** (official, key-free JSON APIs), filtered by role, keywords, location and remote-only. Ranking is deterministic keyword overlap, so searching costs zero AI credits. |
| Platform search | **LinkedIn** and **Y Combinator** open their official sites. Neither publishes a job-search API, so listings are never scraped or invented. |
| Match | A keyword match appears on every card. The AI fit score, strengths and honest gaps are produced when you generate documents. |
| Draft | One OpenRouter call writes a tailored resume and a cover letter from your own resume, and lists what the posting wants that your resume does not evidence. |
| Review & approve | You edit both documents in the app. Nothing is approved automatically, and approval is required before an application can be marked applied. |
| Apply kit | Copy-ready name, email, headline, skills, education and location, plus a checklist and a link to the original posting. There is no auto-submit. |
| Track | Saved → awaiting review → approved → applied → interview / offer / rejected. Every change is event-logged. |

Guarantees enforced by the API, not just the UI:

- A listing is only stored from a fetched feed or from text you pasted; nothing is generated.
- Tracking the same posting twice, or the same role at the same company, returns `409 duplicate_application`.
- `applied` requires an approved draft, and is refused if another application to that role is already applied.
- Cross-site mutations are blocked by the same origin check as the rest of the app.
- Only the Worker talks to OpenRouter; the key never reaches the browser.

Free-tier notes: feed responses are cached for 15 minutes in D1 and discovery is limited to 30 searches per
user per hour. Generating documents counts against the same 60/day per-user AI allowance, and the
OpenRouter free-model budget remains the real ceiling.

## How the security model works

- Passwords: PBKDF2-SHA256, 100,000 iterations, per-user random salt, constant-time comparison.
- Sessions: 32-byte random token in an `httpOnly`, `SameSite=Lax` cookie (plus `Secure` on HTTPS).
  Only the SHA-256 hash of the token is stored.
- Every data route requires a session and filters by the authenticated `user_id` — client-supplied
  ids are never trusted.
- Mutating requests must come from the same origin (CSRF defence on top of `SameSite`).
- Login, signup and password reset are rate limited per IP; AI calls are limited per user.
- AI responses are parsed, shape-checked and clamped before they are stored or returned.

### Password reset without an email service

There is no transactional email provider configured, so signup issues a one-time **recovery code**
(16 characters, stored only as a hash). "Forgot password" accepts your email plus that code. Keep it
somewhere safe. If you later add an email provider (Resend, Postmark, SES…), swap this flow for
emailed reset links.

---

## Assumptions and limitations

- **AI output is an estimate.** Scores are directional, not an ATS verdict, and do not guarantee
  interviews or offers. The UI says so wherever a score appears.
- **Job listings come from official public feeds.** Remotive, Arbeitnow, Jobicy and Himalayas publish key-free
  JSON APIs; every result links back to the original posting. LinkedIn and Y Combinator expose no public
  job-search API, so CareerCanvas links to their official sites instead of scraping them.
- **Applications are submitted by you, on the employer's site.** There is no auto-submit: a draft must be
  reviewed and approved first, and the same role at the same company cannot be applied to twice.
- Roadmap resources are drawn from a curated library of genuinely free links, not generated URLs.
- Free OpenRouter models vary in quality and availability; switch `OPENROUTER_MODEL` if one is
  retired.
- Mock interviews are text-only (no speech capture).

---

## Project layout

```
careercanvas/
├── index.html                 # SPA shell + fonts
├── deploy.json                # Freebuff Sites manifest
├── wrangler.jsonc             # Worker + D1 + assets config
├── worker/
│   ├── index.ts               # Hono app, middleware, static fallback
│   ├── lib/                   # db schema, auth, AI client, resources, guards
│   └── routes/                # auth, profile, resume, match, roadmap, projects, interview, jobs, dashboard
├── src/
│   ├── App.tsx                # routes + guards
│   ├── lib/                   # api client, auth context, types, utils
│   ├── components/            # design system, hero illustration, app shell
│   ├── data/careers.ts        # curated career tracks
│   └── pages/                 # landing, auth, onboarding, dashboard, features, applications, profile
└── scripts/smoke.mjs          # end-to-end API test
```
