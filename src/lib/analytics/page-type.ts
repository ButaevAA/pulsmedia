import { isLocale } from '../i18n'
import { keyForSegment, pathSegments, sectionKeyForSegment, type PathKey } from '../routes'

/** Sahifa turlari: home, article, section + routes.ts kalitlari (topic, data, search, …) + other. Xom yo‘l saqlanmaydi. */
export type PageType = 'home' | 'article' | 'section' | PathKey | 'other'

export const PAGE_TYPES: readonly string[] = ['home', 'article', 'section', ...Object.keys(pathSegments), 'other']

function decode(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** /{til}/... yo‘l → sahifa turi. Til bo‘lmasa yoki noma’lum bo‘lak — 'other'. */
export function pageTypeOf(pathname: string | null | undefined): PageType {
  const path = (pathname ?? '').split(/[?#]/)[0] ?? ''
  const segs = path.split('/').filter(Boolean).map(decode)
  const lang = segs[0]
  if (!isLocale(lang)) return 'other'
  const rest = segs.slice(1)
  if (rest.length === 0) return 'home'
  const section = sectionKeyForSegment(lang, rest[0]!)
  if (section) return rest.length === 1 ? 'section' : rest.length === 2 ? 'article' : 'other'
  return keyForSegment(lang, rest[0]!) ?? 'other'
}

/** Crawl log uchun yo‘l guruhi: sahifa turi yoki api / markdown / static / other. */
export function pathGroupOf(path: string, opts: { accept?: string | null } = {}): string {
  const p = (path || '').split(/[?#]/)[0] ?? ''
  if (p === '/api' || p.startsWith('/api/')) return 'api'
  if (p.startsWith('/_next/') || p.startsWith('/assets/') || p.startsWith('/media/') || /\.(js|mjs|css|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp4|webm|pdf)$/i.test(p)) return 'static'
  const t = pageTypeOf(p)
  if (t === 'article' && opts.accept && /text\/markdown/i.test(opts.accept)) return 'markdown'
  return t
}
