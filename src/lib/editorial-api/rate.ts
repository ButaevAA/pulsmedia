import { createRateLimiter, type RateResult } from '../public-api/rate-limit'
import { editorialConfig } from './config'

/** Kalit bo‘yicha so‘rov limiti (daqiqasiga). Bitta jarayon xotirasida (next start). */
export const keyLimiter = createRateLimiter({ limit: () => editorialConfig().rateLimit })

/**
 * Noto‘g‘ri kalit urinishlari (IP bo‘yicha): limitdan oshsa — shu oynada 429, kalit tekshirilmaydi.
 * Faqat muvaffaqiyatsiz urinishlar sanaladi.
 */
const failLimiter = createRateLimiter({ limit: () => editorialConfig().authFailLimit })
const blocked = new Map<string, number>()

export function authBlocked(ip: string): number | null {
  const until = blocked.get(ip)
  if (!until) return null
  if (until <= Date.now()) {
    blocked.delete(ip)
    return null
  }
  return Math.ceil((until - Date.now()) / 1000)
}

export function recordAuthFailure(ip: string): RateResult {
  const r = failLimiter.check(`fail:${ip}`)
  if (!r.allowed) {
    if (blocked.size > 10_000) blocked.clear()
    blocked.set(ip, r.reset * 1000)
  }
  return r
}

export function resetLimiters() {
  keyLimiter.clear()
  failLimiter.clear()
  blocked.clear()
}
