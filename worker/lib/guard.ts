import type { Context } from 'hono'
import type { AppEnv } from '../types'
import { aiUsageToday, rateLimit } from './db'
import { jsonError } from './http'
import { currentUser } from './http'

export const DAILY_AI_LIMIT = 60
const PER_MINUTE_LIMIT = 4

/**
 * Applies per-user rate limits before an AI call. Usage is recorded by the
 * route only after a successful generation, so failed attempts do not burn
 * the daily allowance.
 */
export async function guardAi(c: Context<AppEnv>, feature: string) {
  const user = currentUser(c)
  const db = c.env.DB

  const burst = await rateLimit(db, `ai:${user.id}:${feature}`, PER_MINUTE_LIMIT, 60_000)
  if (!burst.allowed) {
    return jsonError(c, 429, 'rate_limited', 'That was a lot of requests at once. Please wait a few seconds and retry.', {
      retryAfter: burst.retryAfter,
    })
  }

  const used = await aiUsageToday(db, user.id)
  if (used >= DAILY_AI_LIMIT) {
    return jsonError(
      c,
      429,
      'daily_limit',
      `You have used all ${DAILY_AI_LIMIT} AI generations for today. Your allowance resets within 24 hours.`,
      { limit: DAILY_AI_LIMIT },
    )
  }
  return null
}

export function aiFailureResponse(
  c: Context<AppEnv>,
  error: { status: number; code: string; message: string; retryAfter?: number },
) {
  const status = ([400, 401, 402, 403, 404, 409, 422, 429, 500, 502, 503, 504] as const).includes(
    error.status as 400,
  )
    ? (error.status as 400 | 401 | 402 | 403 | 404 | 409 | 422 | 429 | 500 | 502 | 503 | 504)
    : 502
  return c.json(
    { error: { code: error.code, message: error.message, ...(error.retryAfter ? { retryAfter: error.retryAfter } : {}) } },
    status,
  )
}
