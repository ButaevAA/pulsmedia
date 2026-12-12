/**
 * Public Data API kvotasi: xotiradagi qat’iy oyna (fixed window), mijoz IP manzili bo‘yicha.
 * Bitta jarayon uchun (next start). Xarita muddati o‘tgan yozuvlardan tozalanadi va qattiq chegaraga ega.
 */

export const DEFAULT_RATE_LIMIT = 120
export const WINDOW_MS = 60_000
/** Xaritadagi eng ko‘p kalit soni (shundan oshsa — muddati o‘tganlar, keyin eng eskilari o‘chiriladi). */
export const MAX_KEYS = 10_000

export type RateResult = { allowed: boolean; limit: number; remaining: number; /** Unix soniya. */ reset: number; retryAfter: number }

type Entry = { count: number; start: number }

export function createRateLimiter(opts: { limit?: number | (() => number); windowMs?: number; maxKeys?: number; now?: () => number } = {}) {
  const windowMs = opts.windowMs ?? WINDOW_MS
  const maxKeys = opts.maxKeys ?? MAX_KEYS
  const now = opts.now ?? Date.now
  const limitOf = () => (typeof opts.limit === 'function' ? opts.limit() : (opts.limit ?? DEFAULT_RATE_LIMIT))
  const map = new Map<string, Entry>()

  function prune(t: number) {
    for (const [k, e] of map) if (t - e.start >= windowMs) map.delete(k)
    // Hamma oyna hali ochiq bo‘lsa ham chegara saqlanadi: Map kiritilish tartibida — eng eskilari birinchi.
    while (map.size >= maxKeys) map.delete(map.keys().next().value as string)
  }

  function check(key: string): RateResult {
    const t = now()
    const limit = limitOf()
    let e = map.get(key)
    if (!e || t - e.start >= windowMs) {
      if (e) map.delete(key)
      if (map.size >= maxKeys) prune(t)
      e = { count: 0, start: t }
      map.set(key, e)
    }
    e.count += 1
    const resetMs = e.start + windowMs
    return {
      allowed: e.count <= limit,
      limit,
      remaining: Math.max(0, limit - e.count),
      reset: Math.ceil(resetMs / 1000),
      retryAfter: Math.max(1, Math.ceil((resetMs - t) / 1000)),
    }
  }

  return { check, size: () => map.size, clear: () => map.clear() }
}

/** Env `PUBLIC_API_RATE_LIMIT` (musbat butun son) standart 120 ni almashtiradi. */
export function envLimit(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.PUBLIC_API_RATE_LIMIT)
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_RATE_LIMIT
}

/** Mijoz kaliti: x-forwarded-for birinchi qiymati, keyin x-real-ip, bo‘lmasa 'anon'. */
export function clientKey(headers: Headers): string {
  const xff = headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (xff) return xff.slice(0, 100)
  const real = headers.get('x-real-ip')?.trim()
  return real ? real.slice(0, 100) : 'anon'
}

export function rateHeaders(r: RateResult): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(r.limit),
    'X-RateLimit-Remaining': String(r.remaining),
    'X-RateLimit-Reset': String(r.reset),
    ...(r.allowed ? {} : { 'Retry-After': String(r.retryAfter) }),
  }
}

/** Ilova bo‘ylab yagona cheklovchi. */
export const apiLimiter = createRateLimiter({ limit: () => envLimit() })
