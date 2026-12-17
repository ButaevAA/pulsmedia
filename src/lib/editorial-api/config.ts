import type { KeyEnv } from './keys'

/** Nashr API’si sozlamalari (env). Barcha chegaralar sozlamada; standartlar xavfsiz tomonda. */
const int = (v: string | undefined, d: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : d
}

export type EditorialConfig = {
  enabled: boolean
  env: KeyEnv
  requireHttps: boolean
  maxUploadBytes: number
  maxPixels: number
  minWidth: number
  minHeight: number
  rateLimit: number
  authFailLimit: number
  fileFetchHosts: string[]
  selfOrigin: string
  verifyPages: boolean
  pageTimeoutMs: number
  idempotencyTtlHours: number
}

export function editorialConfig(env: Record<string, string | undefined> = process.env): EditorialConfig {
  const prod = env.NODE_ENV === 'production'
  return {
    enabled: env.EDITORIAL_API_ENABLED !== '0',
    // Sinov serveri (staging) ham NODE_ENV=production bilan ishlaydi: u yerda EDITORIAL_API_ENV=test qo‘yiladi.
    env: env.EDITORIAL_API_ENV === 'live' || env.EDITORIAL_API_ENV === 'test' ? env.EDITORIAL_API_ENV : prod ? 'live' : 'test',
    requireHttps: env.EDITORIAL_API_REQUIRE_HTTPS ? env.EDITORIAL_API_REQUIRE_HTTPS !== '0' : prod,
    maxUploadBytes: int(env.EDITORIAL_API_MAX_UPLOAD_BYTES, 15 * 1024 * 1024),
    maxPixels: int(env.EDITORIAL_API_MAX_PIXELS, 50_000_000),
    minWidth: int(env.EDITORIAL_API_MIN_WIDTH, 800),
    minHeight: int(env.EDITORIAL_API_MIN_HEIGHT, 450),
    rateLimit: int(env.EDITORIAL_API_RATE_LIMIT, 60),
    authFailLimit: int(env.EDITORIAL_API_AUTH_FAIL_LIMIT, 20),
    fileFetchHosts: (env.EDITORIAL_API_FILE_FETCH_HOSTS ?? 'files.oaiusercontent.com')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
    selfOrigin: (env.EDITORIAL_API_SELF_ORIGIN || `http://127.0.0.1:${env.PORT || 3000}`).replace(/\/$/, ''),
    verifyPages: env.EDITORIAL_API_VERIFY_PAGES !== '0',
    pageTimeoutMs: int(env.EDITORIAL_API_PAGE_TIMEOUT_MS, 20_000),
    idempotencyTtlHours: int(env.EDITORIAL_API_IDEMPOTENCY_TTL_HOURS, 24),
  }
}
