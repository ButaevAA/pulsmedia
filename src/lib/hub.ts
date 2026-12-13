import { isLocale, locales, type Locale } from './i18n'
import { href } from './routes'

/**
 * Knowledge Hub (agents.pulsnotes.uz, PLAN.md 12.3 PR 13, addendum 11, GEO-08): sof funksiyalar.
 *
 * - Hub — asosiy saytning nusxasi emas va AI uchun boshqa faktlar ko‘rsatadigan sayt ham emas: brauzer ham, agent ham
 *   bir xil ma’lumotni ko‘radi. Hub sahifalari CMSdagi o‘sha nashr qilingan ma’lumotdan yig‘iladi.
 * - Manzillar: https://agents.pulsnotes.uz/{til}/{bo‘lim}/ — bo‘lim nomlari hamma tilda inglizcha.
 * - Asosiy saytdagi sahifaning aynan nusxasi bo‘ladigan manzillar (lug‘at, tashkilot sahifasi) → 301 asosiy saytga.
 * - Kam materialli bo‘lim (THIN_MIN dan kam) — `noindex, follow` va hub sitemap’ida yo‘q, lekin halol ko‘rsatiladi.
 *
 * Bu modul next/payload’siz (proxy va vitest uchun).
 */

export const HUB_SECTIONS = [
  'banks',
  'fintech',
  'payments',
  'statistics',
  'datasets',
  'regulations',
  'islamic-finance',
  'research',
  'questions',
  'glossary',
  'about',
  'search',
] as const
export type HubSection = (typeof HUB_SECTIONS)[number]

export const isHubSection = (v: string | undefined | null): v is HubSection => !!v && (HUB_SECTIONS as readonly string[]).includes(v)

/** Ro‘yxat bo‘limlari (ma’lumot soni bo‘yicha indekslanadi). */
export const LIST_SECTIONS = ['banks', 'fintech', 'payments', 'statistics', 'datasets', 'regulations', 'islamic-finance', 'research', 'questions'] as const
export type ListSection = (typeof LIST_SECTIONS)[number]
export const isListSection = (v: string): v is ListSection => (LIST_SECTIONS as readonly string[]).includes(v)

/** Hub navigatsiyasidagi bo‘limlar (lug‘at asosiy saytga olib boradi, qidiruv alohida tugma). */
export const NAV_SECTIONS: readonly HubSection[] = ['banks', 'fintech', 'payments', 'statistics', 'datasets', 'regulations', 'islamic-finance', 'research', 'questions', 'glossary', 'about']

/** Tashkilot turlari (Organizations.type) ↔ hub bo‘limlari. */
export const ORG_SECTION_TYPE = { banks: 'bank', fintech: 'fintech', payments: 'payments' } as const
export type OrgSection = keyof typeof ORG_SECTION_TYPE
export const isOrgSection = (v: string): v is OrgSection => v in ORG_SECTION_TYPE

/** Kam materialli sahifa chegarasi: bundan kam yozuv — noindex va sitemap’dan tashqari. */
export const THIN_MIN = 3

export const DEFAULT_HUB_HOST = 'agents.pulsnotes.uz'

const trimSlash = (s: string) => s.replace(/\/+$/, '')

/** Asosiy sayt manzili (canonical’lar bilan bir xil manba). */
export const mainSite = () => trimSlash(process.env.NEXT_PUBLIC_SITE_URL || 'https://pulsnotes.uz')
/** Hub manzili: NEXT_PUBLIC_HUB_URL, bo‘lmasa https://agents.pulsnotes.uz. */
export const hubSite = () => trimSlash(process.env.NEXT_PUBLIC_HUB_URL || `https://${DEFAULT_HUB_HOST}`)

/** Asosiy saytga mutlaq havola: mainUrl(href('uz','banks')) → https://pulsnotes.uz/uz/banklar/ */
export function mainUrl(path: string, site = mainSite()): string {
  if (/^https?:\/\//.test(path)) return path
  return site + (path.startsWith('/') ? path : `/${path}`)
}

/** Public Data API havolasi: apiUrl('/entities/kapitalbank/', 'en') → https://pulsnotes.uz/api/v1/entities/kapitalbank/?lang=en */
export function apiUrl(path: string, locale?: Locale, site = mainSite()): string {
  const p = path.startsWith('/') ? path : `/${path}`
  return `${site}/api/v1${p}${locale ? `?lang=${locale}` : ''}`
}

/** Hub ichki manzili (nisbiy): hubHref('uz','banks') → /uz/banks/ */
export function hubHref(locale: Locale, section?: HubSection): string {
  return section ? `/${locale}/${section}/` : `/${locale}/`
}

/**
 * Hub hosti: HUB_HOST (standart agents.pulsnotes.uz) yoki `agents.` bilan boshlanadigan har qanday host
 * (lokal: agents.localhost:3280). Port hisobga olinmaydi.
 */
export function isHubHost(hostHeader: string | null | undefined, hubHost = process.env.HUB_HOST || DEFAULT_HUB_HOST): boolean {
  const host = (hostHeader || '').split(':')[0]!.trim().toLowerCase()
  if (!host) return false
  const configured = hubHost.split(':')[0]!.trim().toLowerCase()
  return host === configured || host.startsWith('agents.')
}

/** Kam materiallimi (THIN_MIN dan kam). */
export const isThin = (count: number) => count < THIN_MIN

/**
 * Hub sahifasi indekslanadimi: qidiruv — hech qachon; “Hub haqida” — har doim (statik, to‘liq matn);
 * bosh sahifa va ro‘yxatlar — kamida THIN_MIN ta yozuv bo‘lsa.
 */
export function hubIndexable(section: HubSection | 'home', count: number): boolean {
  if (section === 'search' || section === 'glossary') return false
  if (section === 'about') return true
  return !isThin(count)
}

export type HubPageRef = { locale: Locale; section: HubSection | 'home'; count: number; lastmod?: string | null }

/** Hub sitemap’i: faqat indekslanadigan sahifalar, hreflang — shu sahifa indekslanadigan tillar orasida. */
export function hubSitemapUrls(pages: HubPageRef[], hub = hubSite()) {
  const ok = pages.filter((p) => hubIndexable(p.section, p.count))
  const pathOf = (p: HubPageRef) => (p.section === 'home' ? hubHref(p.locale) : hubHref(p.locale, p.section))
  return ok.map((p) => {
    const peers = locales.filter((l) => ok.some((q) => q.section === p.section && q.locale === l))
    const alternates = peers.length > 1 ? [...peers.map((l) => ({ hreflang: l, href: hub + pathOf({ ...p, locale: l }) })), { hreflang: 'x-default', href: hub + pathOf({ ...p, locale: peers.includes('uz') ? 'uz' : peers[0]! }) }] : []
    return { loc: hub + pathOf(p), lastmod: p.lastmod ?? null, alternates }
  })
}

/** Hub robots.txt: asosiy sayt bilan bir xil indekslash o‘chirgichi (Sayt sozlamalari). */
export function buildHubRobots({ hub, indexingEnabled }: { hub: string; indexingEnabled: boolean }): string {
  if (!indexingEnabled) return ['# puls. Knowledge Hub — indekslash o‘chirilgan (CMS: Sayt sozlamalari → Botlar va indekslar).', 'User-agent: *', 'Disallow: /', ''].join('\n')
  return ['# puls. Knowledge Hub — asosiy sayt bilan bir xil faktlar; manba: CMS.', 'User-agent: *', 'Allow: /', '', `Sitemap: ${hub}/sitemap.xml`, ''].join('\n')
}

// ---------------------------------------------------------------------------
// Proxy qarori (hub hostida)

export type HubDecision =
  | { kind: 'rewrite'; pathname: string }
  | { kind: 'redirect'; location: string; status: 301 | 302 }
  | { kind: 'notfound' }
  | { kind: 'next' }

/** Asosiy saytdagi aynan nusxa sahifalar: hub bo‘limi/slug → asosiy sayt manzili. */
function detailTarget(locale: Locale, section: string, slug: string): string | null {
  if (isOrgSection(section)) return href(locale, 'organization', slug)
  if (section === 'datasets' || section === 'statistics') return href(locale, 'data', slug)
  if (section === 'regulations') return href(locale, 'document', slug)
  return null
}

const decode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/**
 * Hub hostidagi so‘rov uchun qaror (proxy.ts ishlatadi). `search` — `?…` bilan yoki bo‘sh.
 * - `/` → 302 /uz/; `/openapi.json` → 301 asosiy /api/v1/openapi.json;
 * - `/robots.txt`, `/sitemap.xml`, `/{til}/`, `/{til}/{bo‘lim}/` → ichki /_hub/... (so‘rov parametrlari saqlanadi);
 * - `/{til}/glossary/` → 301 asosiy lug‘at; `/{til}/banks/{slug}/` va h.k. → 301 asosiy sahifa;
 * - `/_hub/...` to‘g‘ridan-to‘g‘ri → 404; `/assets/...`, favicon → o‘tkaziladi;
 * - qolgan hammasi → 301 asosiy saytning o‘sha manziliga (so‘rov bilan).
 */
export function hubDecision(pathname: string, search: string, site = mainSite()): HubDecision {
  const parts = pathname.split('/').filter(Boolean)
  const toMain = (path: string, keepQuery = true): HubDecision => ({ kind: 'redirect', location: mainUrl(path, site) + (keepQuery ? search : ''), status: 301 })
  if (!parts.length) return { kind: 'redirect', location: hubHref('uz'), status: 302 }
  const [first, second, ...rest] = parts as [string, string | undefined, ...string[]]
  if (first === '_hub') return { kind: 'notfound' }
  if (first === 'assets' || (parts.length === 1 && /^(favicon\.ico|apple-touch-icon.*\.png|icon.*\.(png|svg))$/.test(first))) return { kind: 'next' }
  if (parts.length === 1 && first === 'robots.txt') return { kind: 'rewrite', pathname: '/_hub/robots.txt' }
  if (parts.length === 1 && first === 'sitemap.xml') return { kind: 'rewrite', pathname: '/_hub/sitemap.xml' }
  if (parts.length === 1 && first === 'openapi.json') return toMain('/api/v1/openapi.json', false)
  if (!isLocale(first)) return toMain(pathname)
  if (!second) return { kind: 'rewrite', pathname: `/_hub/${first}/` }
  const section = decode(second)
  if (!isHubSection(section)) return toMain(pathname)
  if (!rest.length) {
    if (section === 'glossary') return toMain(href(first, 'glossary'), false)
    return { kind: 'rewrite', pathname: `/_hub/${first}/${section}/` }
  }
  if (section === 'glossary') return toMain(href(first, 'glossary', decode(rest[0]!)), false)
  const target = rest.length === 1 ? detailTarget(first, section, decode(rest[0]!)) : null
  return target ? toMain(target, false) : toMain(pathname)
}

// ---------------------------------------------------------------------------
// JSON-LD: CollectionPage + ItemList, asosiy saytning WebSite tuguniga isPartOf

export type HubLdItem = { name: string; url: string }

export function hubCollectionLd(input: { url: string; name: string; description?: string | null; locale: Locale; dateModified?: string | null; items: HubLdItem[]; websiteId: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${input.url}#webpage`,
    url: input.url,
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    inLanguage: input.locale,
    isPartOf: { '@id': input.websiteId },
    ...(input.dateModified ? { dateModified: input.dateModified } : {}),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: input.items.length,
      itemListElement: input.items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: it.url })),
    },
  }
}
