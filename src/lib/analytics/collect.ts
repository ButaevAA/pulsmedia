import { isLocale, type Locale } from '../i18n'
import { botOf } from './crawlers'
import { SHARE_NETWORKS, type Metric } from './metrics'
import { pageTypeOf } from './page-type'
import { classifyReferrer, normalizeHost } from './referrer'

/**
 * POST /api/collect/ tanasi (birinchi tomon, cookie’siz):
 * { e: 'pv'|'cta_view'|'cta_click'|'rec_click'|'share'|'read', l: locale, p: pathname, r?: referrer HOST (faqat
 *   tabning birinchi sahifasida; '' = referrer yo‘q), u?: ma’lum utm_source, k?: joylashuv yoki ulashish tarmog‘i,
 *   a?: maqola ID }
 * Maqola ID faqat maqola sahifasida (pageTypeOf(p) === 'article') hisobga olinadi.
 */
export const COLLECT_MAX_BYTES = 2048
export const COLLECT_EVENTS = ['pv', 'cta_view', 'cta_click', 'rec_click', 'share', 'read'] as const
export type CollectEvent = { e: (typeof COLLECT_EVENTS)[number]; l: Locale; p: string; r?: string; u?: string; k?: string; a?: string }

const KEYS = new Set(['e', 'l', 'p', 'r', 'u', 'k', 'a'])
const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max

/** Qat’iy tekshiruv: noma’lum kalit, tur yoki qiymat → null. */
export function parseCollectBody(raw: string): CollectEvent | null {
  if (!raw || raw.length > COLLECT_MAX_BYTES) return null
  let o: unknown
  try {
    o = JSON.parse(raw)
  } catch {
    return null
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null
  const b = o as Record<string, unknown>
  if (Object.keys(b).some((k) => !KEYS.has(k))) return null
  if (!(COLLECT_EVENTS as readonly unknown[]).includes(b.e)) return null
  if (!isStr(b.l, 2) || !isLocale(b.l)) return null
  if (!isStr(b.p, 300) || !/^\/[^\s]*$/.test(b.p)) return null
  const ev: CollectEvent = { e: b.e as CollectEvent['e'], l: b.l, p: b.p }
  if (b.r !== undefined) {
    if (!isStr(b.r, 253) || (b.r !== '' && !normalizeHost(b.r))) return null
    ev.r = b.r
  }
  if (b.u !== undefined) {
    if (!isStr(b.u, 64) || !/^[a-z0-9._-]+$/i.test(b.u)) return null
    ev.u = b.u
  }
  if (b.k !== undefined) {
    if (!isStr(b.k, 40) || !/^[a-z0-9_-]+$/i.test(b.k)) return null
    ev.k = b.k
  }
  if (b.a !== undefined) {
    if (!isStr(b.a, 12) || !/^\d+$/.test(b.a)) return null
    ev.a = b.a
  }
  if ((ev.e === 'cta_view' || ev.e === 'cta_click') && !ev.k) return null
  if ((ev.e === 'rec_click' || ev.e === 'share' || ev.e === 'read') && !ev.a) return null
  if (ev.e === 'share' && !(SHARE_NETWORKS as readonly string[]).includes(ev.k ?? '')) return null
  if (ev.e === 'read' && ev.k !== undefined) return null
  if (ev.e !== 'pv' && (ev.r !== undefined || ev.u !== undefined)) return null
  return ev
}

/** Bot yoki skript User-Agent’i (saqlanmaydi; faqat so‘rovni e’tiborsiz qoldirish uchun). */
export function isBotUserAgent(ua: string | null | undefined): boolean {
  return botOf(ua) !== null
}

/** Hodisa → oshiriladigan hisoblagichlar. */
type Count = { metric: Metric; dims: [string, string, string] }

export function countsForEvent(ev: CollectEvent, siteHosts: string[]): Count[] {
  const type = pageTypeOf(ev.p)
  // Maqola ID faqat maqola sahifasida ishonchli (boshqa sahifada e’tiborsiz qoldiriladi).
  const article = type === 'article' && ev.a ? ev.a : ''
  switch (ev.e) {
    case 'pv': {
      const out: Count[] = [{ metric: 'pageview', dims: [ev.l, type, article] }]
      // Referrer kaliti faqat tabning birinchi sahifasida yuboriladi: shundagina kirish (landing) sanaladi.
      if (ev.r !== undefined) {
        const c = classifyReferrer(ev.r, siteHosts, ev.u)
        if (c.channel !== 'internal') {
          out.push({ metric: 'landing', dims: [c.channel, c.source, ev.l] })
          if (article) out.push({ metric: 'article_landing', dims: [article, `${c.channel}:${c.source}`, ev.l] })
        }
      }
      return out
    }
    case 'cta_view':
    case 'cta_click': {
      const out: Count[] = [{ metric: ev.e, dims: [ev.k!, ev.l, ''] }]
      if (article) out.push({ metric: ev.e === 'cta_view' ? 'article_cta_view' : 'article_cta_click', dims: [article, ev.k!, ev.l] })
      return out
    }
    case 'rec_click':
      return [{ metric: 'rec_click', dims: [ev.a!, ev.l, ''] }]
    case 'share':
      return article ? [{ metric: 'share_click', dims: [article, ev.k!, ev.l] }] : []
    case 'read':
      return article ? [{ metric: 'read_complete', dims: [article, ev.l, ''] }] : []
  }
}

/** Same-origin tekshiruvi: Sec-Fetch-Site cross-site/same-site yoki begona Origin → false. */
export function isSameOrigin(headers: Headers, siteHosts: string[]): boolean {
  const sfs = headers.get('sec-fetch-site')
  if (sfs && sfs !== 'same-origin') return false
  const origin = headers.get('origin')
  if (origin && origin !== 'null') {
    let host = ''
    try {
      host = new URL(origin).host.toLowerCase()
    } catch {
      return false
    }
    return siteHosts.map((h) => h.toLowerCase()).includes(host)
  }
  if (origin === 'null') return false
  return true
}
