import { recordCount } from '../analytics/record'
import { apiStatusClass } from '../analytics/metrics'

import { apiLimiter, clientKey, rateHeaders } from './rate-limit'
import { error, errorFrom } from './respond'

/**
 * GET marshrut o‘rami: avval kvota (429 + Retry-After), keyin ishlov; har javobga X-RateLimit-* sarlavhalari,
 * kutilmagan xato — 500 `internal` (ichki tafsilotlarsiz).
 */
/** /api/v1/{endpoint}/... → endpoint nomi (index — /api/v1/). */
export function endpointOf(url: string): string {
  let path = ''
  try {
    path = new URL(url, 'http://x').pathname
  } catch {
    return 'other'
  }
  const seg = path.replace(/^\/api\/v1\/?/, '').split('/')[0] ?? ''
  if (!seg) return 'index'
  return /^[a-z0-9._-]{1,40}$/i.test(seg) ? seg.toLowerCase() : 'other'
}

/** GEO tahlil: api_request (endpoint / holat sinfi). Fire-and-forget. */
function count(req: Request, status: number) {
  recordCount('api_request', [endpointOf(req.url), apiStatusClass(status)])
}

export function apiGet<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    const rate = apiLimiter.check(clientKey(req.headers))
    const headers = rateHeaders(rate)
    if (!rate.allowed) return (count(req, 429), error(429, 'rate_limited', `Too many requests: ${rate.limit} per minute. Retry after ${rate.retryAfter} s.`, { limit: rate.limit, retry_after: rate.retryAfter }, headers))
    try {
      const res = await fn(req, ctx)
      for (const [k, v] of Object.entries(headers)) res.headers.set(k, v)
      count(req, res.status)
      return res
    } catch (e) {
      const res = errorFrom(e, headers)
      count(req, res.status)
      return res
    }
  }
}
