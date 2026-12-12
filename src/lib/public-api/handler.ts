import { apiLimiter, clientKey, rateHeaders } from './rate-limit'
import { error, errorFrom } from './respond'

/**
 * GET marshrut o‘rami: avval kvota (429 + Retry-After), keyin ishlov; har javobga X-RateLimit-* sarlavhalari,
 * kutilmagan xato — 500 `internal` (ichki tafsilotlarsiz).
 */
export function apiGet<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    const rate = apiLimiter.check(clientKey(req.headers))
    const headers = rateHeaders(rate)
    if (!rate.allowed) return error(429, 'rate_limited', `Too many requests: ${rate.limit} per minute. Retry after ${rate.retryAfter} s.`, { limit: rate.limit, retry_after: rate.retryAfter }, headers)
    try {
      const res = await fn(req, ctx)
      for (const [k, v] of Object.entries(headers)) res.headers.set(k, v)
      return res
    } catch (e) {
      return errorFrom(e, headers)
    }
  }
}
