import { locales, toIsoWithOffset, type Locale } from './i18n'

/**
 * Topilish fayllari (PLAN.md 7.1, 7.8, 7.9 T2/T7/T8): sitemap, Google News sitemap, RSS 2.0, robots.txt, llms.txt.
 * Bu yerda faqat sof funksiyalar (CMS so‘rovlari feeds-data.ts da), testlar shu modulni tekshiradi.
 * Barcha sanalar +05:00 (Asia/Samarkand).
 */

const DEFAULT_SITE = 'https://pulsnotes.uz'

/** Sayt manzili: NEXT_PUBLIC_SITE_URL (canonical’lar bilan bir xil), bo‘lmasa Sayt sozlamalaridagi asosiy domen. Oxirida slash yo‘q. */
export function resolveSiteUrl(env: string | undefined | null, primaryDomain?: string | null): string {
  const raw = (env || primaryDomain || DEFAULT_SITE).trim()
  return raw.replace(/\/+$/, '')
}

// XML 1.0 da ruxsat etilmagan boshqaruv belgilarini olib tashlaydi.
// eslint-disable-next-line no-control-regex
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g

export function escapeXml(value: string | null | undefined): string {
  return (value ?? '')
    .replace(INVALID_XML, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

const toDate = (v: Date | string | null | undefined): Date | null => {
  if (!v) return null
  const d = v instanceof Date ? v : new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

/** W3C datetime +05:00 bilan (sitemap lastmod, news:publication_date). */
export function w3cDate(v: Date | string | null | undefined): string | null {
  const d = toDate(v)
  return d ? toIsoWithOffset(d) : null
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const pad = (n: number) => String(n).padStart(2, '0')

/** RFC 822 sana +0500 bilan (RSS pubDate): “Tue, 01 Dec 2026 10:00:00 +0500”. */
export function rfc822(v: Date | string | null | undefined): string | null {
  const d = toDate(v)
  if (!d) return null
  const s = new Date(d.getTime() + 5 * 60 * 60 * 1000)
  return `${DAYS[s.getUTCDay()]}, ${pad(s.getUTCDate())} ${MONTHS[s.getUTCMonth()]} ${s.getUTCFullYear()} ${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}:${pad(s.getUTCSeconds())} +0500`
}

/** Eng so‘nggi sana (lastmod hisoblash uchun). */
export function latestDate(values: Array<string | Date | null | undefined>): string | null {
  let best: Date | null = null
  for (const v of values) {
    const d = toDate(v)
    if (d && (!best || d > best)) best = d
  }
  return best ? best.toISOString() : null
}

/** Maqola lastmod: faqat mazmunli yangilanish (contentUpdatedAt), bo‘lmasa birinchi nashr; updatedAt hech qachon. */
export function articleLastmod(a: { contentUpdatedAt?: string | null; firstPublishedAt?: string | null; publishedAt?: string | null }): string | null {
  return a.contentUpdatedAt || a.firstPublishedAt || a.publishedAt || null
}

// ---------------------------------------------------------------------------
// Sitemap

export type Alternate = { hreflang: string; href: string }
export type SitemapUrl = { loc: string; lastmod?: string | null; alternates?: Alternate[] }
export type SitemapRef = { loc: string; lastmod?: string | null }

/**
 * hreflang ro‘yxati: o‘zi va faqat haqiqatan nashr qilingan tarjimalar + x-default (o‘zbekchasi, bo‘lmasa birinchi mavjud til).
 * `paths` — har til uchun nisbiy manzil (mavjud bo‘lmagan til — undefined).
 */
export function buildAlternates(site: string, paths: Partial<Record<Locale, string | null | undefined>>): Alternate[] {
  const live = locales.filter((l) => paths[l])
  if (!live.length) return []
  const out: Alternate[] = live.map((l) => ({ hreflang: l, href: site + paths[l] }))
  const def = paths.uz ? 'uz' : live[0]!
  out.push({ hreflang: 'x-default', href: site + paths[def] })
  return out
}

export function buildUrlset(urls: SitemapUrl[]): string {
  const hasAlt = urls.some((u) => u.alternates?.length)
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${hasAlt ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : ''}>`,
  ]
  for (const u of urls) {
    lines.push('  <url>', `    <loc>${escapeXml(u.loc)}</loc>`)
    const lastmod = w3cDate(u.lastmod)
    if (lastmod) lines.push(`    <lastmod>${lastmod}</lastmod>`)
    for (const a of u.alternates ?? []) lines.push(`    <xhtml:link rel="alternate" hreflang="${escapeXml(a.hreflang)}" href="${escapeXml(a.href)}"/>`)
    lines.push('  </url>')
  }
  lines.push('</urlset>', '')
  return lines.join('\n')
}

export function buildSitemapIndex(refs: SitemapRef[]): string {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
  for (const r of refs) {
    lines.push('  <sitemap>', `    <loc>${escapeXml(r.loc)}</loc>`)
    const lastmod = w3cDate(r.lastmod)
    if (lastmod) lines.push(`    <lastmod>${lastmod}</lastmod>`)
    lines.push('  </sitemap>')
  }
  lines.push('</sitemapindex>', '')
  return lines.join('\n')
}

/** Bola sitemap nomlari: /sitemaps/{til}-{tur}.xml */
export const SITEMAP_KINDS = ['pages', 'articles'] as const
export type SitemapKind = (typeof SITEMAP_KINDS)[number]

export function parseSitemapName(name: string): { locale: Locale; kind: SitemapKind } | null {
  const m = /^(uz|ru|en)-(pages|articles)\.xml$/.exec(name)
  return m ? { locale: m[1] as Locale, kind: m[2] as SitemapKind } : null
}

export const sitemapPath = (locale: Locale, kind: SitemapKind) => `/sitemaps/${locale}-${kind}.xml`

// ---------------------------------------------------------------------------
// Google News sitemap

export type NewsEntry = { loc: string; title: string; language: Locale; publishedAt: string }

export const NEWS_WINDOW_MS = 2 * 24 * 60 * 60 * 1000
export const NEWS_MAX = 1000

/** “Hozir”: PULS_TODAY berilgan bo‘lsa — o‘sha kunning oxiri (+05:00), aks holda joriy vaqt. */
export function newsNow(pulsToday: string | undefined | null, now = new Date()): Date {
  if (pulsToday && /^\d{4}-\d{2}-\d{2}$/.test(pulsToday)) return new Date(`${pulsToday}T23:59:59+05:00`)
  return now
}

/** Oxirgi 2 kunda nashr qilinganlar, eng yangisi birinchi, ko‘pi bilan 1000 ta. */
export function selectNews<T extends { publishedAt: string }>(items: T[], now: Date): T[] {
  const to = now.getTime()
  const from = to - NEWS_WINDOW_MS
  return items
    .filter((i) => {
      const t = Date.parse(i.publishedAt)
      return !Number.isNaN(t) && t > from && t <= to
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, NEWS_MAX)
}

export function buildNewsSitemap(entries: NewsEntry[], publicationName = 'puls.'): string {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">',
  ]
  for (const e of entries.slice(0, NEWS_MAX)) {
    lines.push(
      '  <url>',
      `    <loc>${escapeXml(e.loc)}</loc>`,
      '    <news:news>',
      '      <news:publication>',
      `        <news:name>${escapeXml(publicationName)}</news:name>`,
      `        <news:language>${e.language}</news:language>`,
      '      </news:publication>',
      `      <news:publication_date>${w3cDate(e.publishedAt)}</news:publication_date>`,
      `      <news:title>${escapeXml(e.title)}</news:title>`,
      '    </news:news>',
      '  </url>',
    )
  }
  lines.push('</urlset>', '')
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// RSS 2.0

export type RssItem = {
  title: string
  link: string
  description?: string | null
  pubDate?: string | null
  categories?: string[]
  authors?: string[]
}
export type RssChannel = {
  title: string
  link: string
  selfUrl: string
  description: string
  language: Locale
  items: RssItem[]
}

export const RSS_LIMIT = 50

export function buildRss(ch: RssChannel): string {
  const items = ch.items.slice(0, RSS_LIMIT)
  const lastBuild = rfc822(latestDate(items.map((i) => i.pubDate)))
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    `    <title>${escapeXml(ch.title)}</title>`,
    `    <link>${escapeXml(ch.link)}</link>`,
    `    <description>${escapeXml(ch.description)}</description>`,
    `    <language>${ch.language}</language>`,
    `    <atom:link href="${escapeXml(ch.selfUrl)}" rel="self" type="application/rss+xml"/>`,
  ]
  if (lastBuild) lines.push(`    <lastBuildDate>${lastBuild}</lastBuildDate>`)
  for (const i of items) {
    lines.push('    <item>', `      <title>${escapeXml(i.title)}</title>`, `      <link>${escapeXml(i.link)}</link>`, `      <guid isPermaLink="true">${escapeXml(i.link)}</guid>`)
    if (i.description) lines.push(`      <description>${escapeXml(i.description)}</description>`)
    const pub = rfc822(i.pubDate)
    if (pub) lines.push(`      <pubDate>${pub}</pubDate>`)
    for (const c of i.categories ?? []) if (c) lines.push(`      <category>${escapeXml(c)}</category>`)
    // RSS 2.0 <author> e-pochta talab qiladi; muallif ismi uchun standart dc:creator.
    for (const a of i.authors ?? []) if (a) lines.push(`      <dc:creator>${escapeXml(a)}</dc:creator>`)
    lines.push('    </item>')
  }
  lines.push('  </channel>', '</rss>', '')
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// robots.txt

export type CrawlerToggles = {
  searchBots?: boolean | null
  userFetchers?: boolean | null
  trainingBots?: boolean | null
  googleExtended?: boolean | null
  yandex?: boolean | null
}

/** Sayt sozlamalaridagi o‘chirgichlar → user-agent’lar (PLAN.md 7.8, T2). */
export const CRAWLER_GROUPS: Record<keyof CrawlerToggles, string[]> = {
  searchBots: ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot'],
  userFetchers: ['ChatGPT-User', 'Claude-User'],
  trainingBots: ['GPTBot', 'ClaudeBot'],
  googleExtended: ['Google-Extended'],
  yandex: ['YandexBot', 'YandexAdditional'],
}

/** Qidiruv indekslari: har doim ruxsat. */
export const ALWAYS_ALLOWED = ['Googlebot', 'Bingbot']

/** Hamma botlar uchun yopiq yo‘llar (va autentifikatsiya bilan). */
export const PRIVATE_PATHS = ['/admin', '/api', '/preview']

export type RobotsInput = { site: string; indexingEnabled: boolean; crawlers?: CrawlerToggles | null }

export function buildRobots({ site, indexingEnabled, crawlers }: RobotsInput): string {
  if (!indexingEnabled) {
    return [
      '# puls. — indekslash o‘chirilgan (CMS: Sayt sozlamalari → Botlar va indekslar).',
      'User-agent: *',
      'Disallow: /',
      '',
    ].join('\n')
  }
  const allowed = [...ALWAYS_ALLOWED]
  const blocked: string[] = []
  for (const key of Object.keys(CRAWLER_GROUPS) as Array<keyof CrawlerToggles>) {
    // Standart qiymat: ruxsat (maydon bo‘sh bo‘lsa ham).
    const on = crawlers?.[key] !== false
    ;(on ? allowed : blocked).push(...CRAWLER_GROUPS[key])
  }
  const privateRules = PRIVATE_PATHS.map((p) => `Disallow: ${p}`)
  const lines = ['User-agent: *', 'Allow: /', ...privateRules, '']
  lines.push(...allowed.map((ua) => `User-agent: ${ua}`), 'Allow: /', ...privateRules, '')
  if (blocked.length) lines.push(...blocked.map((ua) => `User-agent: ${ua}`), 'Disallow: /', '')
  lines.push(`Sitemap: ${site}/sitemap.xml`, `Sitemap: ${site}/news-sitemap.xml`, '')
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// llms.txt

export type LlmsLink = { title: string; url: string; note?: string | null }
export type LlmsInput = {
  name: string
  summary: string
  details?: string[]
  sections: Array<{ heading: string; links: LlmsLink[] }>
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim()

export function buildLlmsTxt(input: LlmsInput): string {
  const lines = [`# ${oneLine(input.name)}`, '', `> ${oneLine(input.summary)}`, '']
  for (const d of input.details ?? []) lines.push(oneLine(d), '')
  for (const s of input.sections) {
    if (!s.links.length) continue
    lines.push(`## ${oneLine(s.heading)}`, '')
    for (const l of s.links) lines.push(`- [${oneLine(l.title)}](${l.url})${l.note ? `: ${oneLine(l.note)}` : ''}`)
    lines.push('')
  }
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// HTTP javoblari

export const FEED_CACHE = 'public, max-age=0, s-maxage=900, stale-while-revalidate=3600'

export const xmlResponse = (body: string, type = 'application/xml') =>
  new Response(body, { headers: { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': FEED_CACHE } })

export const textResponse = (body: string, type = 'text/plain') =>
  new Response(body, { headers: { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': FEED_CACHE } })
