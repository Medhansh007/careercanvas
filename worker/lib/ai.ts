import type { Env } from '../types'

export type AiFailure = { status: number; code: string; message: string; retryAfter?: number }
export type AiResult = { ok: true; data: Record<string, unknown> } | { ok: false; error: AiFailure }

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'

/**
 * Default model. The `openrouter/free` router can land on a reasoning model that
 * spends the whole token budget thinking and returns null content, so we pin a
 * free instruct model that reliably honours the JSON contract instead.
 * Override with the OPENROUTER_MODEL variable.
 */
export const DEFAULT_MODEL = 'baidu/ernie-5.5-flash-preview:free'

/**
 * Free models are throttled in shared upstream pools, so a single model is not
 * dependable. These are tried in order when the primary model is rate limited,
 * unavailable, or returns no usable content.
 *
 * Every id here must exist in the OpenRouter catalogue (`GET /api/v1/models`);
 * a retired id silently burns one failing attempt per AI call. The catalogue
 * changes, so re-check it before adding or removing an entry.
 */
export const FALLBACK_MODELS = [
  'google/gemma-4-31b-it:free',
  'particle-ai/particle-1:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'nvidia/nemotron-3.5-lightning:free',
  'google/gemma-4-26b-a4b-it:free',
  'recursive/flint-v1.0:free',
]

const TOTAL_BUDGET_MS = 70_000
const ATTEMPT_TIMEOUT_MS = 22_000

function extractJson(text: string): Record<string, unknown> | null {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim()
  const attempts = [cleaned]
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start >= 0 && end > start) attempts.push(cleaned.slice(start, end + 1))
  for (const candidate of attempts) {
    try {
      const parsed = JSON.parse(candidate)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>
    } catch {
      /* try the next candidate */
    }
  }
  return null
}

/** Seconds until 00:00 UTC, when OpenRouter's free-model allowance resets. */
function secondsUntilUtcMidnight(): number {
  const now = new Date()
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  return Math.max(60, Math.ceil((midnight - now.getTime()) / 1000))
}

function retryAfterFrom(response: Response): number | undefined {
  const raw = response.headers.get('retry-after')
  if (!raw) return undefined
  const seconds = Number(raw)
  if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds)
  const date = Date.parse(raw)
  if (Number.isFinite(date)) return Math.max(1, Math.ceil((date - Date.now()) / 1000))
  return undefined
}

function mapStatus(status: number, model: string, providerMessage: string): AiFailure {
  if (status === 401 || status === 403) {
    return {
      status: 502,
      code: 'ai_auth_failed',
      message: 'The AI provider rejected the API key. Update OPENROUTER_API_KEY in your server secrets.',
    }
  }
  if (status === 402) {
    return {
      status: 402,
      code: 'ai_credits',
      message: 'The OpenRouter account has run out of credits for this model. Switch OPENROUTER_MODEL to a free model or top up.',
    }
  }
  if (status === 404) {
    return {
      status: 502,
      code: 'ai_model_unavailable',
      message: `The model "${model}" is not available. Set OPENROUTER_MODEL to another model id and try again.`,
    }
  }
  if (status === 429) {
    return {
      status: 429,
      code: 'ai_rate_limited',
      message: 'The AI provider is rate limiting requests. Wait a moment and retry, or switch to another model.',
    }
  }
  if (status === 400 || status === 422) {
    return {
      status: 502,
      code: 'ai_bad_request',
      message: `The AI request was rejected${providerMessage ? `: ${providerMessage.slice(0, 180)}` : '.'}`,
    }
  }
  return {
    status: 502,
    code: 'ai_upstream_error',
    message: 'The AI service is temporarily unavailable. Please retry in a few moments.',
  }
}

/**
 * Calls OpenRouter with a strict JSON contract. The API key never leaves the
 * Worker, and the response is parsed and validated before reaching the client.
 */
export async function callAiJson(
  env: Env,
  opts: { system: string; user: string; maxTokens?: number; temperature?: number },
): Promise<AiResult> {
  const apiKey = env.OPENROUTER_API_KEY?.trim()
  if (!apiKey) {
    return {
      ok: false,
      error: {
        status: 503,
        code: 'ai_not_configured',
        message:
          'AI is not configured yet. Add OPENROUTER_API_KEY to your server secrets (Sites → Secrets, or .dev.vars locally) and retry.',
      },
    }
  }

  const primary = env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL
  const models = [primary, ...FALLBACK_MODELS.filter((m) => m !== primary)]
  const startedAt = Date.now()

  let rateLimitError: AiFailure | null = null
  let hardError: AiFailure | null = null
  let lastModelError: AiFailure | null = null
  let dailyLimitHit = false

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      // Keep the whole call inside the Worker's request budget instead of
      // letting six models with 22s timeouts stack up for minutes.
      const remaining = TOTAL_BUDGET_MS - (Date.now() - startedAt)
      if (remaining < 4_000) break

      const body: Record<string, unknown> = {
        model,
        messages: [
          { role: 'system', content: opts.system },
          { role: 'user', content: opts.user },
        ],
        temperature: opts.temperature ?? 0.4,
        max_tokens: opts.maxTokens ?? 2600,
      }
      if (attempt === 0) body.response_format = { type: 'json_object' }

      let response: Response
      try {
        response = await fetch(OPENROUTER_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': env.APP_ORIGIN || 'https://careercanvas.app',
            'X-Title': 'CareerCanvas',
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(Math.min(ATTEMPT_TIMEOUT_MS, remaining)),
        })
      } catch {
        hardError = {
          status: 504,
          code: 'ai_timeout',
          message: 'The AI service took too long to respond. Please retry.',
        }
        break
      }

      if (!response.ok) {
        const raw = await response.text().catch(() => '')
        let providerMessage = ''
        try {
          const parsed = JSON.parse(raw) as { error?: { message?: string } }
          providerMessage = parsed?.error?.message ?? ''
        } catch {
          providerMessage = raw
        }
        // Some models reject response_format; retry once without it.
        if ((response.status === 400 || response.status === 422) && attempt === 0) {
          continue
        }

        if (response.status === 429) {
          // OpenRouter reports both "shared pool busy" and "free-model daily
          // allowance used" as 429. They need different messages, because only
          // one of them is worth retrying in a minute.
          if (/daily|per[- ]day|free[- ]models?[- ]per[- ]day|quota|credit/i.test(providerMessage)) {
            dailyLimitHit = true
          }
          rateLimitError = {
            status: 429,
            code: dailyLimitHit ? 'ai_daily_limit' : 'ai_rate_limited',
            message: dailyLimitHit
              ? `This deployment has used its free AI allowance for today. It resets at 00:00 UTC (in about ${Math.ceil(secondsUntilUtcMidnight() / 3600)} hours), and every AI feature works again after that.`
              : 'Every free AI model is busy right now. Please wait a minute and retry.',
            retryAfter: retryAfterFrom(response) ?? (dailyLimitHit ? secondsUntilUtcMidnight() : 30),
          }
          lastModelError = rateLimitError
          break
        }

        const mapped = mapStatus(response.status, model, providerMessage)
        lastModelError = mapped
        // A retired model id is not the user's problem: just try the next model.
        if (response.status !== 404) hardError = mapped
        break
      }

      const payload = (await response.json().catch(() => null)) as
        | { choices?: { message?: { content?: string | null } }[] }
        | null
      const content = payload?.choices?.[0]?.message?.content
      if (typeof content === 'string') {
        const parsed = extractJson(content)
        if (parsed) return { ok: true, data: parsed }
      }

      lastModelError = {
        status: 502,
        code: 'ai_invalid_response',
        message: 'The AI returned an unreadable response. Please retry.',
      }
      break
    }
    if (dailyLimitHit) break
  }

  // Prefer the most actionable failure: a real provider error (bad key, no
  // credits) over generic throttling, and the daily-cap message over both.
  if (dailyLimitHit && rateLimitError) return { ok: false, error: rateLimitError }
  if (hardError) return { ok: false, error: hardError }
  if (rateLimitError) return { ok: false, error: rateLimitError }
  return {
    ok: false,
    error: lastModelError ?? {
      status: 502,
      code: 'ai_unknown',
      message: 'The AI request failed. Please retry.',
    },
  }
}

export const BASE_SYSTEM_PROMPT = [
  'You are CareerCanvas, a senior career coach, technical recruiter and hiring manager with 15 years of experience.',
  'You give specific, honest, actionable guidance grounded only in the information the user provides.',
  'Never invent employers, salaries, job listings, certifications or credentials the user does not have.',
  'If the input is thin, say what is missing rather than fabricating details.',
  'Respond with a single valid JSON object that matches the requested schema exactly.',
  'No markdown, no code fences, no commentary outside the JSON.',
].join(' ')

export function clampScore(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(0, Math.min(100, Math.round(n)))
}

export function asText(value: unknown, max = 1200): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

export function asList(value: unknown, maxItems = 12, maxLength = 240): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, maxItems)
    .map((item) => item.slice(0, maxLength))
}

export function asObjects<T>(
  value: unknown,
  map: (item: Record<string, unknown>) => T | null,
  maxItems = 12,
): T[] {
  if (!Array.isArray(value)) return []
  const out: T[] = []
  for (const item of value.slice(0, maxItems)) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const mapped = map(item as Record<string, unknown>)
      if (mapped) out.push(mapped)
    }
  }
  return out
}
