import { countsForEvent, COLLECT_MAX_BYTES, isBotUserAgent, isSameOrigin, parseCollectBody } from '@/lib/analytics/collect'
import { recordCount } from '@/lib/analytics/record'
import { clientKey, createRateLimiter } from '@/lib/public-api/rate-limit'

/**
 * Birinchi tomon hodisalari (PLAN.md 12.3 PR 12): faqat POST, ≤ 2 KB, same-origin, cookie’siz.
 * IP faqat kvota kaliti sifatida xotirada; User-Agent faqat bot tekshiruvi uchun — hech biri saqlanmaydi.
 */
export const dynamic = 'force-dynamic'

const limiter = createRateLimiter({ limit: 60 })
const NO_STORE = { 'Cache-Control': 'no-store' }
const empty = (status: number) => new Response(null, { status, headers: NO_STORE })

function siteHosts(req: Request): string[] {
  const hosts = new Set<string>()
  const h = req.headers.get('host')
  if (h) hosts.add(h.toLowerCase())
  try {
    if (process.env.NEXT_PUBLIC_SITE_URL) hosts.add(new URL(process.env.NEXT_PUBLIC_SITE_URL).host.toLowerCase())
  } catch {
    // e’tiborsiz
  }
  return [...hosts]
}

export async function POST(req: Request): Promise<Response> {
  const hosts = siteHosts(req)
  if (!isSameOrigin(req.headers, hosts)) return empty(403)
  const rate = limiter.check(clientKey(req.headers))
  if (!rate.allowed) return new Response(null, { status: 429, headers: { ...NO_STORE, 'Retry-After': String(rate.retryAfter) } })
  const type = (req.headers.get('content-type') ?? 'text/plain').split(';')[0]!.trim().toLowerCase()
  if (type !== 'text/plain' && type !== 'application/json') return empty(415)
  if (Number(req.headers.get('content-length') || 0) > COLLECT_MAX_BYTES) return empty(413)
  let raw = ''
  try {
    const buf = await req.arrayBuffer()
    if (buf.byteLength > COLLECT_MAX_BYTES) return empty(413)
    raw = new TextDecoder().decode(buf)
  } catch {
    return empty(400)
  }
  const ev = parseCollectBody(raw)
  if (!ev) return empty(400)
  if (isBotUserAgent(req.headers.get('user-agent'))) return empty(204)
  for (const c of countsForEvent(ev, hosts)) recordCount(c.metric, c.dims)
  return empty(204)
}

const notAllowed = () => new Response(null, { status: 405, headers: { ...NO_STORE, Allow: 'POST' } })
export const GET = notAllowed
export const PUT = notAllowed
export const PATCH = notAllowed
export const DELETE = notAllowed
