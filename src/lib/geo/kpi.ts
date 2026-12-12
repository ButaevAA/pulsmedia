import { tashkentDay, type Metric } from '../analytics/metrics'
import { BENCH_LOCALES, PLATFORMS, TARGET_PER_LOCALE, TARGET_TOTAL, TEST_GROUPS, type BenchLocale } from './benchmark'

/**
 * GEO Analytics KPI’lari (addendum 8). SOF funksiyalar: oddiy massivlar kiradi, natija chiqadi.
 * Nisbatlar `{ value, numerator, denominator }`: maxraj 0 bo‘lsa value = null (ekranda “N/A”), hech qachon 0% emas.
 * Benchmark javoblari, saytning birinchi tomon hisoblagichlari va crawl loglari bir-biriga aralashtirilmaydi.
 */

export type Ratio = { value: number | null; numerator: number; denominator: number }
export const ratio = (numerator: number, denominator: number): Ratio => ({ value: denominator > 0 ? numerator / denominator : null, numerator, denominator })

export type Id = number | string

export type KpiPrompt = {
  id: Id
  promptId: string
  locale: string
  category?: string | null
  entities: string[]
  topics: string[]
  targetUrls: string[]
  testGroup?: string | null
  status?: string | null
}
export type KpiRun = {
  id: Id
  label?: string | null
  platform: string
  model?: string | null
  searchMode?: string | null
  locale?: string | null
  source?: string | null
  startedAt?: string | null
}
export type KpiCitation = { id?: string | null; url: string; isPuls: boolean; review?: string | null; position?: number | null }
export type KpiResponse = {
  id: Id
  run: Id | null
  prompt: Id | null
  status: string
  answeredAt?: string | null
  brandMentioned?: boolean | null
  citations: KpiCitation[]
}
/** Javob + uning prompti va run’i (filtrlar shu ustida). `at` — answeredAt, bo‘lmasa run boshlangan vaqt. */
export type BenchRow = { response: KpiResponse; prompt: KpiPrompt | null; run: KpiRun | null; at: string | null }

export function joinRows(responses: KpiResponse[], prompts: KpiPrompt[], runs: KpiRun[]): BenchRow[] {
  const p = new Map(prompts.map((x) => [String(x.id), x]))
  const r = new Map(runs.map((x) => [String(x.id), x]))
  return responses.map((response) => {
    const run = response.run != null ? (r.get(String(response.run)) ?? null) : null
    return {
      response,
      prompt: response.prompt != null ? (p.get(String(response.prompt)) ?? null) : null,
      run,
      at: response.answeredAt || run?.startedAt || null,
    }
  })
}

// ---------- Filtrlar ----------

export type GeoFilters = {
  from: string
  to: string
  lang: BenchLocale | ''
  platform: string
  entity: string
  topic: string
  url: string
  group: string
}
export const FILTER_KEYS = ['from', 'to', 'lang', 'platform', 'entity', 'topic', 'url', 'group'] as const
export const DEFAULT_PERIOD_DAYS = 30

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const first = (v: string | string[] | undefined | null) => (Array.isArray(v) ? v[0] : v) ?? ''

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** GET parametrlari → filtrlar. Noto‘g‘ri qiymat e’tiborsiz; davr standarti — oxirgi 30 kun (Toshkent kuni). */
export function parseFilters(sp: Record<string, string | string[] | undefined> | undefined, today: string = tashkentDay()): GeoFilters {
  const g = (k: string) => first(sp?.[k]).trim()
  let to = DAY_RE.test(g('to')) ? g('to') : today
  let from = DAY_RE.test(g('from')) ? g('from') : addDays(to, -(DEFAULT_PERIOD_DAYS - 1))
  if (from > to) [from, to] = [to, from]
  const lang = g('lang').toLowerCase()
  const platform = g('platform').toLowerCase()
  const group = g('group').toLowerCase()
  return {
    from,
    to,
    lang: (BENCH_LOCALES as readonly string[]).includes(lang) ? (lang as BenchLocale) : '',
    platform: (PLATFORMS as readonly string[]).includes(platform) ? platform : '',
    entity: g('entity').slice(0, 100),
    topic: g('topic').slice(0, 100),
    url: g('url').slice(0, 500),
    group: (TEST_GROUPS as readonly string[]).includes(group) ? group : '',
  }
}

/** Filtrlar → query string (bo‘sh qiymatlarsiz). */
export function filterQuery(f: Partial<GeoFilters>, keys: readonly string[] = FILTER_KEYS): string {
  const q = new URLSearchParams()
  for (const k of keys) {
    const v = f[k as keyof GeoFilters]
    if (v) q.set(k, v)
  }
  return q.toString()
}

/** Benchmark filtrlari qo‘llanganmi (davrdan tashqari). */
export const hasBenchFilters = (f: GeoFilters) => !!(f.lang || f.platform || f.entity || f.topic || f.url || f.group)

const dayOfIso = (iso: string | null | undefined): string | null => {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : tashkentDay(d)
}

/** URL filtri: berilgan matn citation yoki maqsadli URL ichida (katta-kichik harfsiz). */
const urlMatches = (u: string, needle: string) => u.toLowerCase().includes(needle.toLowerCase())

export function filterRows(rows: BenchRow[], f: GeoFilters): BenchRow[] {
  return rows.filter((r) => {
    const day = dayOfIso(r.at)
    if (!day || day < f.from || day > f.to) return false
    if (f.lang && r.prompt?.locale !== f.lang) return false
    if (f.platform && r.run?.platform !== f.platform) return false
    if (f.entity && !r.prompt?.entities.includes(f.entity)) return false
    if (f.topic && !r.prompt?.topics.includes(f.topic)) return false
    if (f.group && r.prompt?.testGroup !== f.group) return false
    if (f.url && !r.response.citations.some((c) => urlMatches(c.url, f.url)) && !r.prompt?.targetUrls.some((u) => urlMatches(u, f.url))) return false
    return true
  })
}

// ---------- Benchmark KPI’lari ----------

const valid = (rows: BenchRow[]) => rows.filter((r) => r.response.status === 'valid')

/** AI Citation Rate: Puls URL’iga havola bergan yaroqli javoblar / barcha yaroqli javoblar. */
export function aiCitationRate(rows: BenchRow[]): Ratio {
  const v = valid(rows)
  return ratio(v.filter((r) => r.response.citations.some((c) => c.isPuls)).length, v.length)
}

/** Brand Mention Rate: Puls eslatilgan yaroqli javoblar / yaroqli javoblar. */
export function brandMentionRate(rows: BenchRow[]): Ratio {
  const v = valid(rows)
  return ratio(v.filter((r) => !!r.response.brandMentioned).length, v.length)
}

/** Citation Share: tanlangan doiradagi (yaroqli javoblar) Puls havolalari / barcha havolalar. */
export function citationShare(rows: BenchRow[]): Ratio {
  const cites = valid(rows).flatMap((r) => r.response.citations)
  return ratio(cites.filter((c) => c.isPuls).length, cites.length)
}

/** Citation Accuracy: Puls havolalaridan “to‘g‘ri” deb tekshirilganlar / tekshirilganlar (to‘g‘ri + noto‘g‘ri). */
export function citationAccuracy(rows: BenchRow[]): Ratio {
  const reviewed = valid(rows)
    .flatMap((r) => r.response.citations)
    .filter((c) => c.isPuls && (c.review === 'correct' || c.review === 'incorrect'))
  return ratio(reviewed.filter((c) => c.review === 'correct').length, reviewed.length)
}

export type ReviewItem = { responseId: Id; promptId: string; platform: string; url: string; at: string | null; position: number | null }

/** Tekshiruv navbati: hali baholanmagan Puls havolalari (barcha javob holatlari). */
export function reviewQueue(rows: BenchRow[]): ReviewItem[] {
  return rows.flatMap((r) =>
    r.response.citations
      .filter((c) => c.isPuls && (c.review ?? 'unchecked') === 'unchecked')
      .map((c) => ({ responseId: r.response.id, promptId: r.prompt?.promptId ?? '—', platform: r.run?.platform ?? '—', url: c.url, at: r.at, position: c.position ?? null })),
  )
}

export type RegistryProgress = {
  perLocale: { locale: BenchLocale; approved: number; draft: number; retired: number; target: number }[]
  approved: number
  draft: number
  retired: number
  target: number
  complete: boolean
}

/** Registr: har tilda tasdiqlanganlar / 100; 300 ta (har tilda 100) tasdiqlanmaguncha “to‘liq emas”. */
export function registryProgress(prompts: Pick<KpiPrompt, 'locale' | 'status'>[]): RegistryProgress {
  const perLocale = BENCH_LOCALES.map((locale) => {
    const mine = prompts.filter((p) => p.locale === locale)
    return {
      locale,
      approved: mine.filter((p) => p.status === 'approved').length,
      draft: mine.filter((p) => (p.status ?? 'draft') === 'draft').length,
      retired: mine.filter((p) => p.status === 'retired').length,
      target: TARGET_PER_LOCALE,
    }
  })
  const sum = (k: 'approved' | 'draft' | 'retired') => perLocale.reduce((s, x) => s + x[k], 0)
  const approved = sum('approved')
  return {
    perLocale,
    approved,
    draft: sum('draft'),
    retired: sum('retired'),
    target: TARGET_TOTAL,
    complete: approved >= TARGET_TOTAL && perLocale.every((x) => x.approved >= x.target),
  }
}

// ---------- Freshness ----------

/** Puls URL kaliti: faqat yo‘l (host va query’siz), oxirida “/”. */
export function urlKey(url: string): string | null {
  try {
    const u = new URL(url)
    let p = decodeURI(u.pathname).toLowerCase()
    if (!p.endsWith('/')) p += '/'
    return p
  } catch {
    return url.startsWith('/') ? (url.toLowerCase().split(/[?#]/)[0].replace(/\/?$/, '/')) : null
  }
}

export const median = (xs: number[]): number | null => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export type FreshnessArticle = { url: string; publishedAt: string | null; title?: string; locale?: string }
export type Freshness = {
  observed: { url: string; title?: string; days: number; publishedAt: string; firstCitedAt: string }[]
  censored: { url: string; title?: string; publishedAt: string | null }[]
  median: number | null
}

/**
 * Content Freshness: maqola nashri → shu URL’ning benchmarkda birinchi Puls havolasi (kunlarda).
 * Hech qachon havola berilmagan maqolalar “censored” (noma’lum) ro‘yxatida qoladi, tashlab yuborilmaydi.
 * Nashrdan oldingi havolalar hisobga olinmaydi.
 */
export function contentFreshness(articles: FreshnessArticle[], citations: { url: string; at: string | null }[]): Freshness {
  const firstSeen = new Map<string, number[]>()
  for (const c of citations) {
    const k = urlKey(c.url)
    const t = c.at ? Date.parse(c.at) : NaN
    if (!k || Number.isNaN(t)) continue
    const list = firstSeen.get(k) ?? []
    list.push(t)
    firstSeen.set(k, list)
  }
  const observed: Freshness['observed'] = []
  const censored: Freshness['censored'] = []
  for (const a of articles) {
    const k = urlKey(a.url)
    const pub = a.publishedAt ? Date.parse(a.publishedAt) : NaN
    const times = (k && firstSeen.get(k)) || []
    const after = Number.isNaN(pub) ? [] : times.filter((t) => t >= pub)
    if (!after.length) {
      censored.push({ url: a.url, title: a.title, publishedAt: a.publishedAt })
      continue
    }
    const t = Math.min(...after)
    observed.push({ url: a.url, title: a.title, days: Math.round(((t - pub) / 86400000) * 10) / 10, publishedAt: a.publishedAt!, firstCitedAt: new Date(t).toISOString() })
  }
  observed.sort((a, b) => a.days - b.days)
  return { observed, censored, median: median(observed.map((o) => o.days)) }
}

// ---------- Sayt hisoblagichlari va crawl ----------

export type AnalyticsRow = { day: string; metric: Metric | string; dim1: string; dim2: string; dim3: string; count: number }

const localeDim: Partial<Record<string, 'dim1' | 'dim2' | 'dim3'>> = { pageview: 'dim1', landing: 'dim3', cta_view: 'dim2', cta_click: 'dim2', rec_click: 'dim2', markdown_fetch: 'dim2' }

/** Hisoblagichlar: davr, til (metrikaga mos o‘lcham) va platforma (faqat landing manbasi). */
export function filterAnalytics(rows: AnalyticsRow[], f: Pick<GeoFilters, 'from' | 'to' | 'lang' | 'platform'>): AnalyticsRow[] {
  return rows.filter((r) => {
    if (r.day < f.from || r.day > f.to) return false
    const ld = localeDim[r.metric]
    if (f.lang && ld && r[ld] !== f.lang) return false
    if (f.platform && r.metric === 'landing' && r.dim2 !== f.platform) return false
    return true
  })
}

const sumBy = (rows: AnalyticsRow[], pred: (r: AnalyticsRow) => boolean) => rows.reduce((s, r) => (pred(r) ? s + r.count : s), 0)

/** Markdown Fetch Rate: (200 + 304) / barcha markdown so‘rovlari. */
export function markdownFetchRate(rows: AnalyticsRow[]): Ratio {
  const md = rows.filter((r) => r.metric === 'markdown_fetch')
  return ratio(sumBy(md, (r) => r.dim1 === '200' || r.dim1 === '304'), sumBy(md, () => true))
}

/** AI Referral Sessions: kanal = ai bo‘lgan kirishlar (referrer’siz AI trafigi aniqlanmaydi). */
export const aiReferralSessions = (rows: AnalyticsRow[]) => sumBy(rows, (r) => r.metric === 'landing' && r.dim1 === 'ai')

export type CrawlStats = {
  verified: { total: number; byBot: [string, number][]; byPath: [string, number][]; byStatus: [string, number][] }
  unverified: { total: number; byBot: [string, number][] }
}

const tally = (rows: AnalyticsRow[], key: (r: AnalyticsRow) => string): [string, number][] => {
  const m = new Map<string, number>()
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + r.count)
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

/** AI Crawl Requests: faqat tasdiqlangan (IP/rDNS) botlar; faqat User-Agent bo‘yicha aniqlanganlari alohida. */
export function crawlStats(rows: AnalyticsRow[]): CrawlStats {
  const crawl = rows.filter((r) => r.metric === 'crawl')
  const ver = crawl.filter((r) => r.dim2 === 'verified')
  const unv = crawl.filter((r) => r.dim2 !== 'verified')
  return {
    verified: {
      total: sumBy(ver, () => true),
      byBot: tally(ver, (r) => r.dim1),
      byPath: tally(ver, (r) => r.dim3.split(':')[0] || '—'),
      byStatus: tally(ver, (r) => r.dim3.split(':')[1] || '—'),
    },
    unverified: { total: sumBy(unv, () => true), byBot: tally(unv, (r) => r.dim1) },
  }
}

export type CtaRow = { placement: string; views: number; clicks: number; ctr: Ratio }

/** CTA (Telegram va boshqa joylashuvlar): ko‘rinish, bosish, CTR. Bosish — obunachi emas. */
export function ctaStats(rows: AnalyticsRow[]): { rows: CtaRow[]; total: CtaRow } {
  const places = [...new Set(rows.filter((r) => r.metric === 'cta_view' || r.metric === 'cta_click').map((r) => r.dim1))].sort()
  const mk = (placement: string, pred: (r: AnalyticsRow) => boolean): CtaRow => {
    const views = sumBy(rows, (r) => r.metric === 'cta_view' && pred(r))
    const clicks = sumBy(rows, (r) => r.metric === 'cta_click' && pred(r))
    return { placement, views, clicks, ctr: ratio(clicks, views) }
  }
  return { rows: places.map((p) => mk(p, (r) => r.dim1 === p)), total: mk('Jami', () => true) }
}

export type TrendDay = { day: string; aiLanding: number; markdown: number; markdownOk: number; verifiedCrawls: number; ctaViews: number; ctaClicks: number; ctr: Ratio }

/** Kunlik jadval (faqat ma’lumoti bor kunlar, yangisi yuqorida). */
export function dailyTrends(rows: AnalyticsRow[]): TrendDay[] {
  const days = [...new Set(rows.map((r) => r.day))].sort().reverse()
  return days.map((day) => {
    const d = rows.filter((r) => r.day === day)
    const ctaViews = sumBy(d, (r) => r.metric === 'cta_view')
    const ctaClicks = sumBy(d, (r) => r.metric === 'cta_click')
    return {
      day,
      aiLanding: sumBy(d, (r) => r.metric === 'landing' && r.dim1 === 'ai'),
      markdown: sumBy(d, (r) => r.metric === 'markdown_fetch'),
      markdownOk: sumBy(d, (r) => r.metric === 'markdown_fetch' && (r.dim1 === '200' || r.dim1 === '304')),
      verifiedCrawls: sumBy(d, (r) => r.metric === 'crawl' && r.dim2 === 'verified'),
      ctaViews,
      ctaClicks,
      ctr: ratio(ctaClicks, ctaViews),
    }
  })
}

// ---------- SEO/GEO QA (seo-geo-audits) ----------

export type AuditLike = { article: Id | null; locale?: string | null; result: string; autoSeo?: number | null; autoGeo?: number | null; createdAt: string }
export const SCORE_BUCKETS = ['0–4.5', '5–6.5', '7–8.5', '9–10', '—'] as const
export const scoreBucket = (n: number | null | undefined): (typeof SCORE_BUCKETS)[number] =>
  n == null || Number.isNaN(n) ? '—' : n < 5 ? '0–4.5' : n < 7 ? '5–6.5' : n < 9 ? '7–8.5' : '9–10'

export type QaLocaleStats = {
  locale: BenchLocale
  attempts: number
  pass: number
  override: number
  blocked: number
  passRate: Ratio
  latest: number
  latestBlocked: number
  seo: Record<(typeof SCORE_BUCKETS)[number], number>
  geo: Record<(typeof SCORE_BUCKETS)[number], number>
}

/**
 * Har til: davrdagi nashr urinishlari (o‘tdi / override / bloklandi, pass rate = o‘tdi / urinishlar) va
 * har material bo‘yicha ENG SO‘NGGI tekshiruv ballari taqsimoti + hozir bloklanganlar soni.
 */
export function qaStats(audits: AuditLike[], f: Pick<GeoFilters, 'from' | 'to' | 'lang'>): QaLocaleStats[] {
  const locs = f.lang ? [f.lang] : [...BENCH_LOCALES]
  return locs.map((locale) => {
    const mine = audits.filter((a) => a.locale === locale)
    const inPeriod = mine.filter((a) => {
      const d = dayOfIso(a.createdAt)
      return !!d && d >= f.from && d <= f.to
    })
    const latestBy = new Map<string, AuditLike>()
    for (const a of mine) {
      const k = String(a.article ?? '')
      const prev = latestBy.get(k)
      if (!prev || prev.createdAt < a.createdAt) latestBy.set(k, a)
    }
    const latest = [...latestBy.values()]
    const buckets = (pick: (a: AuditLike) => number | null | undefined) => {
      const o = Object.fromEntries(SCORE_BUCKETS.map((b) => [b, 0])) as Record<(typeof SCORE_BUCKETS)[number], number>
      for (const a of latest) o[scoreBucket(pick(a))]++
      return o
    }
    const pass = inPeriod.filter((a) => a.result === 'pass').length
    return {
      locale,
      attempts: inPeriod.length,
      pass,
      override: inPeriod.filter((a) => a.result === 'override').length,
      blocked: inPeriod.filter((a) => a.result === 'blocked').length,
      passRate: ratio(pass, inPeriod.length),
      latest: latest.length,
      latestBlocked: latest.filter((a) => a.result === 'blocked').length,
      seo: buckets((a) => a.autoSeo),
      geo: buckets((a) => a.autoGeo),
    }
  })
}

// ---------- Formatlash ----------

/** Nisbat → “42.9%” yoki “N/A”. */
export const fmtRatio = (r: Ratio): string => (r.value == null ? 'N/A' : `${(Math.round(r.value * 1000) / 10).toFixed(1)}%`)
