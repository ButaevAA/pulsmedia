/**
 * Public Data API (/api/v1/) javoblari (PLAN.md 12.3 PR 11, GEO-07; addendum 10).
 * Sof modul (payload/next importisiz): bir xil sarlavhalar, tuzilgan xatolar, hajm chegarasi.
 */

export const API_VERSION = '1'

export type ErrorCode = 'bad_request' | 'not_found' | 'method_not_allowed' | 'rate_limited' | 'internal'

/** Hisoblangan javob tanasi shundan katta bo‘lsa — 400 (limit chegaralari bilan amalda bo‘lmaydi). */
export const MAX_BODY_BYTES = 2 * 1024 * 1024

export const CACHE_OK = 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600'
export const CACHE_ERROR = 'no-store'

export const BASE_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'X-Content-Type-Options': 'nosniff',
  'X-API-Version': API_VERSION,
}

const JSON_TYPE = 'application/json; charset=utf-8'

/** So‘rovni to‘xtatib, tuzilgan xato qaytarish uchun. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
  }
}

export const badRequest = (message: string, details?: unknown) => new ApiError(400, 'bad_request', message, details)
export const notFound = (message = 'Resource not found.') => new ApiError(404, 'not_found', message)

function json(status: number, body: unknown, cache: string, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, 'Content-Type': JSON_TYPE, 'Cache-Control': cache, ...extra } })
}

export function error(status: number, code: ErrorCode, message: string, details?: unknown, extra: Record<string, string> = {}): Response {
  return json(status, { error: { code, message, ...(details === undefined ? {} : { details }) } }, CACHE_ERROR, extra)
}

/** 200 javob: `{ data, meta? }`. Tanasi MAX_BODY_BYTES dan oshsa — 400. */
export function ok(data: unknown, meta?: Record<string, unknown>, extra: Record<string, string> = {}): Response {
  const text = JSON.stringify(meta ? { data, meta } : { data })
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return error(400, 'bad_request', 'Response too large; request a smaller page (limit).', undefined, extra)
  }
  return new Response(text, { status: 200, headers: { ...BASE_HEADERS, 'Content-Type': JSON_TYPE, 'Cache-Control': CACHE_OK, ...extra } })
}

export function errorFrom(e: unknown, extra: Record<string, string> = {}): Response {
  if (e instanceof ApiError) return error(e.status, e.code, e.message, e.details, extra)
  console.error('[api/v1]', e)
  return error(500, 'internal', 'Internal error.', undefined, extra)
}

/** CORS preflight. */
export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: { ...BASE_HEADERS, 'Access-Control-Max-Age': '86400', 'Cache-Control': CACHE_OK } })
}

/** API faqat o‘qish uchun: GET va OPTIONS dan boshqa metodlar — 405. */
export function methodNotAllowed(): Response {
  return error(405, 'method_not_allowed', 'This API is read-only. Allowed methods: GET, OPTIONS.', undefined, { Allow: 'GET, OPTIONS' })
}

export const POST = methodNotAllowed
export const PUT = methodNotAllowed
export const PATCH = methodNotAllowed
export const DELETE = methodNotAllowed
