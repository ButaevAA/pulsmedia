import 'server-only'

import { randomBytes } from 'node:crypto'

import { getPayload, type Payload } from 'payload'
import config from '@payload-config'

import { clientKey, rateHeaders } from '../public-api/rate-limit'
import { authenticate, requireScope, type Client } from './auth'
import { editorialConfig, type EditorialConfig } from './config'
import { EditorialError, errorBody } from './errors'
import { publicKeyId } from './keys'
import { authBlocked, keyLimiter, recordAuthFailure } from './rate'
import type { EditorialScope } from './scopes'

export type LogAction = 'whoami' | 'media.upload' | 'media.read' | 'article.create' | 'article.read' | 'article.update' | 'article.publish' | 'unknown'

export type Result = { status: number; body: unknown; articleId?: number | string | null; mediaId?: number | string | null; replay?: boolean; headers?: Record<string, string> }

export type Ctx = { requestId: string; client: Client; payload: Payload; cfg: EditorialConfig; params: Record<string, string> }

const BASE_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-API-Version': 'editorial-1',
}

export const newRequestId = () => `req_${randomBytes(8).toString('hex')}`

function respond(status: number, body: unknown, requestId: string, extra: Record<string, string> = {}): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { ...BASE_HEADERS, 'X-Request-Id': requestId, ...extra } })
}

const pathOf = (url: string) => {
  try {
    return new URL(url).pathname.slice(0, 200)
  } catch {
    return ''
  }
}

async function writeLog(payload: Payload, entry: Record<string, unknown>) {
  await payload.create({ collection: 'editorial-api-log', data: entry as never, depth: 0, overrideAccess: true }).catch((e) => payload.logger.error({ err: e, msg: 'editorial-api-log: yozilmadi' }))
}

/**
 * Nashr API’si marshrut o‘rami (SEC-01/02): so‘rov ID, HTTPS, kalit, limit, ruxsat, xato formati va audit jurnali.
 * Har javob `no-store`; xatoda ichki tafsilot chiqmaydi (500 — faqat request_id).
 */
export function editorialRoute<P extends Record<string, string> = Record<string, string>>(
  opts: { action: LogAction; scope?: EditorialScope | readonly EditorialScope[] },
  fn: (req: Request, ctx: Ctx) => Promise<Result>,
) {
  return async (req: Request, routeCtx: { params: Promise<P> }): Promise<Response> => {
    const started = Date.now()
    const requestId = newRequestId()
    const cfg = editorialConfig()
    if (!cfg.enabled) return respond(404, errorBody(new EditorialError(404, 'not_found', 'Not found.'), requestId), requestId)
    const ip = clientKey(req.headers)
    const payload = await getPayload({ config })
    const log: Record<string, unknown> = { requestId, action: opts.action, method: req.method, path: pathOf(req.url), keyId: publicKeyId(req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')) }
    let headers: Record<string, string> = {}
    let client: Client | null = null
    try {
      if (cfg.requireHttps && req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() === 'http') {
        throw new EditorialError(403, 'https_required', 'HTTPS is required.')
      }
      const wait = authBlocked(ip)
      if (wait) throw Object.assign(new EditorialError(429, 'rate_limited', `Too many failed authentication attempts. Retry after ${wait} s.`), { retryAfter: wait })
      try {
        client = await authenticate(payload, req.headers, cfg)
      } catch (e) {
        if (e instanceof EditorialError && e.status === 401) recordAuthFailure(ip)
        const audit = (e as { audit?: { apiKey: number; serviceUser: number } }).audit
        if (audit) Object.assign(log, audit)
        throw e
      }
      log.apiKey = client.keyDocId
      log.keyId = client.keyId
      log.serviceUser = client.serviceUser.id
      const rate = keyLimiter.check(client.keyId)
      headers = rateHeaders(rate)
      if (!rate.allowed) throw new EditorialError(429, 'rate_limited', `Too many requests: ${rate.limit} per minute for this key. Retry after ${rate.retryAfter} s.`)
      if (opts.scope) requireScope(client, opts.scope)
      const params = ((await routeCtx?.params) ?? {}) as Record<string, string>
      const result = await fn(req, { requestId, client, payload, cfg, params })
      Object.assign(log, { status: result.status, outcome: result.replay ? 'ok_replay' : 'ok', article: numOrNull(result.articleId), media: numOrNull(result.mediaId), idempotencyReplay: !!result.replay })
      return respond(result.status, result.body, requestId, { ...headers, ...(result.headers ?? {}), ...(result.replay ? { 'Idempotent-Replayed': 'true' } : {}) })
    } catch (e) {
      const err = e instanceof EditorialError ? e : null
      if (!err) payload.logger.error({ err: e, msg: `editorial-api ${requestId}: kutilmagan xato` })
      const out = err ?? new EditorialError(500, 'internal', 'Internal error. Quote the request_id when reporting.')
      const retry = (e as { retryAfter?: number }).retryAfter
      if (out.status === 429 && !headers['Retry-After']) headers['Retry-After'] = String(retry ?? 60)
      Object.assign(log, { status: out.status, outcome: out.code, article: numOrNull((out.details as { article_id?: number } | undefined)?.article_id) })
      return respond(out.status, errorBody(out, requestId), requestId, headers)
    } finally {
      log.durationMs = Date.now() - started
      // Kalitsiz shovqin (skanerlar) jurnalni to‘ldirmasin: kalit ID’si bo‘lmagan 401 lar yozilmaydi.
      if (client || log.keyId) await writeLog(payload, log)
    }
  }
}

const numOrNull = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : null)

/** Ruxsat etilmagan metod (masalan, DELETE): 405, kalitsiz ham. */
export function methodNotAllowed(allow: string) {
  return async () => {
    const requestId = newRequestId()
    return respond(405, errorBody(new EditorialError(405, 'method_not_allowed', `Method not allowed. Allowed: ${allow}.`), requestId), requestId, { Allow: allow })
  }
}

/** JSON tana (hajm chegarasi bilan). */
export async function readJson(req: Request, maxBytes = 1_000_000): Promise<unknown> {
  const type = req.headers.get('content-type') ?? ''
  if (!/^application\/json\b/i.test(type)) throw new EditorialError(415, 'unsupported_media_type', 'Send the body as application/json.')
  const len = Number(req.headers.get('content-length') ?? 0)
  if (len > maxBytes) throw new EditorialError(413, 'payload_too_large', `JSON body is larger than ${maxBytes} bytes.`)
  const text = await req.text()
  if (Buffer.byteLength(text) > maxBytes) throw new EditorialError(413, 'payload_too_large', `JSON body is larger than ${maxBytes} bytes.`)
  try {
    return JSON.parse(text)
  } catch {
    throw new EditorialError(400, 'invalid_json', 'Body is not valid JSON.')
  }
}
