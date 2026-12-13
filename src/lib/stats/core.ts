import { tashkentDay } from '../analytics/metrics'

/**
 * Admin “Statistika” (maqola statistikasi) uchun SOF yordamchilar: filtrlarni o‘qish, SQL agregat qatorlarini maqola
 * bo‘yicha yig‘ish, nisbatlar, saralash, kunlarni to‘ldirish va CSV qatorlari. Bazaga murojaat yo‘q (query.ts da).
 * Soxta raqam yo‘q: metrika bo‘yicha hali yozuv bo‘lmasa qiymat null (“Ma’lumot yo‘q”), maxraj 0 bo‘lsa nisbat null (“N/A”).
 * O‘lchamlar ma’nosi — src/lib/analytics/metrics.ts boshidagi izoh.
 */

export const STATS_LOCALES = ['uz', 'ru', 'en'] as const
export type StatsLocale = (typeof STATS_LOCALES)[number]
export const PERIODS = ['7', '30', '90'] as const
export type Period = (typeof PERIODS)[number] | 'custom'
export const DEFAULT_PERIOD: Period = '30'
/** Ixtiyoriy oraliqning eng uzun muddati (kun). */
export const MAX_SPAN_DAYS = 366

export const SORT_KEYS = ['title', 'section', 'date', 'views', 'uz', 'ru', 'en', 'read', 'cta', 'share', 'source', 'rec'] as const
export type SortKey = (typeof SORT_KEYS)[number]
export type SortDir = 'asc' | 'desc'

export type StatsFilters = {
  period: Period
  from: string
  to: string
  locale: StatsLocale | 'all'
  /** Bo‘lim ID (raqam) yoki '' */
  section: string
  /** Muallif ID (raqam) yoki '' */
  author: string
  sort: SortKey
  dir: SortDir
}

/** Maqola statistikasi metrikalari (pageview — faqat maqola sahifasi, dim2 = 'article'). */
export const STATS_METRICS = ['pageview', 'read_complete', 'article_cta_view', 'article_cta_click', 'share_click', 'article_landing', 'rec_click', 'markdown_fetch'] as const
export type StatsMetric = (typeof STATS_METRICS)[number]
/** dim1 = maqola ID bo‘lgan metrikalar. */
export const ARTICLE_DIM1_METRICS = ['read_complete', 'article_cta_view', 'article_cta_click', 'share_click', 'article_landing', 'rec_click'] as const

export const STATS_METRIC_LABELS: Record<StatsMetric, string> = {
  pageview: 'Maqola ko‘rishlari',
  read_complete: 'O‘qib chiqish',
  article_cta_view: 'Telegram CTA ko‘rinishi',
  article_cta_click: 'Telegram CTA bosish',
  share_click: 'Ulashish',
  article_landing: 'Kirish manbalari',
  rec_click: 'Tavsiya bosish',
  markdown_fetch: 'Markdown so‘rovlari',
}

export const NO_DATA = 'Ma’lumot yo‘q'
export const NOT_CONNECTED = 'Ulanmagan'
export const NA = 'N/A'
export const UNIQUE_NOT_MEASURED = 'O‘lchanmaydi (cookie/ID yig‘ilmaydi)'

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const ID_RE = /^\d{1,12}$/
const first = (v: string | string[] | undefined | null) => ((Array.isArray(v) ? v[0] : v) ?? '').trim()

/** Haqiqiy kalendar sanasimi (YYYY-MM-DD, masalan 2026-02-30 — yo‘q). */
export function isDay(s: string): boolean {
  const m = DAY_RE.exec(s)
  if (!m) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Ikki sana orasidagi kunlar soni (ikkalasi ham kiradi). */
export const spanDays = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1

export const isArticleId = (s: string) => ID_RE.test(s)

/**
 * URL parametrlari → filtrlar. Davr: period=7|30|90 (bugun bilan tugaydi, Toshkent vaqti) yoki ixtiyoriy oraliq
 * (period=custom yoki period yo‘q, from/to bilan; bugundan oshmaydi). Noto‘g‘ri qiymatlar jimgina standartga qaytadi.
 */
export function parseStatsFilters(sp: Record<string, string | string[] | undefined> | undefined, today: string = tashkentDay()): StatsFilters {
  const g = (k: string) => first(sp?.[k])
  const p = g('period')
  let period: Period = (PERIODS as readonly string[]).includes(p) ? (p as Period) : DEFAULT_PERIOD
  let from: string
  let to: string
  const rawFrom = g('from')
  const rawTo = g('to')
  if ((p === 'custom' || p === '') && (isDay(rawFrom) || isDay(rawTo))) {
    period = 'custom'
    to = isDay(rawTo) ? rawTo : today
    from = isDay(rawFrom) ? rawFrom : addDays(to, -(Number(DEFAULT_PERIOD) - 1))
    if (from > to) [from, to] = [to, from]
    // Kelajakdagi kunlar 0 bilan to‘ldirilmasin: oraliq bugun bilan cheklanadi.
    if (to > today) to = today
    if (from > to) from = to
    if (spanDays(from, to) > MAX_SPAN_DAYS) from = addDays(to, -(MAX_SPAN_DAYS - 1))
  } else {
    to = today
    from = addDays(to, -(Number(period) - 1))
  }
  const l = g('locale').toLowerCase()
  const locale = (STATS_LOCALES as readonly string[]).includes(l) ? (l as StatsLocale) : 'all'
  const section = isArticleId(g('section')) ? g('section') : ''
  const author = isArticleId(g('author')) ? g('author') : ''
  const s = g('sort')
  const desc = s.startsWith('-')
  const key = desc ? s.slice(1) : s
  const sort = (SORT_KEYS as readonly string[]).includes(key) ? (key as SortKey) : 'views'
  const dir: SortDir = (SORT_KEYS as readonly string[]).includes(key) ? (desc ? 'desc' : 'asc') : 'desc'
  return { period, from, to, locale, section, author, sort, dir }
}

/** Filtrlar → query string (standart qiymatlarsiz). `over` — ustidan yoziladigan qiymatlar. */
export function statsQuery(f: StatsFilters, over: Partial<StatsFilters> = {}, keys: readonly (keyof StatsFilters)[] = ['period', 'from', 'to', 'locale', 'section', 'author', 'sort']): string {
  const x = { ...f, ...over }
  const q = new URLSearchParams()
  for (const k of keys) {
    if (k === 'period') q.set('period', x.period)
    else if (k === 'from' || k === 'to') {
      if (x.period === 'custom') q.set(k, x[k])
    } else if (k === 'locale') {
      if (x.locale !== 'all') q.set('locale', x.locale)
    } else if (k === 'sort') {
      if (!(x.sort === 'views' && x.dir === 'desc')) q.set('sort', `${x.dir === 'desc' ? '-' : ''}${x.sort}`)
    } else if (k === 'section' || k === 'author') {
      if (x[k]) q.set(k, x[k])
    }
  }
  return q.toString()
}

// ── Nisbatlar va formatlash ──

export type Ratio = { value: number | null; numerator: number; denominator: number }
/** Maxraj 0 → value = null (“N/A”), hech qachon 0% emas. */
export const ratio = (numerator: number, denominator: number): Ratio => ({ value: denominator > 0 ? numerator / denominator : null, numerator, denominator })
export const fmtRatio = (r: Ratio | null | undefined): string => (r == null ? NO_DATA : r.value == null ? NA : `${(Math.round(r.value * 1000) / 10).toFixed(1)}%`)
/** Butun son: 12 345 (bo‘sh joy bilan guruhlangan). */
export const fmtInt = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
/** YYYY-MM-DD → DD.MM.YYYY */
export const fmtDay = (day: string | null | undefined): string => (day && isDay(day) ? `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}` : '—')

// ── Metrika qachondan beri yig‘iladi ──

export type SinceMap = Partial<Record<StatsMetric, string>>
/** Metrika tanlangan davr oxirigacha yozilganmi (yo‘q bo‘lsa raqam emas, “Ma’lumot yo‘q”). */
export const hasData = (since: SinceMap, m: StatsMetric, to: string): boolean => !!since[m] && since[m]! <= to
export const sinceText = (since: SinceMap, m: StatsMetric): string => (since[m] ? `Ma’lumot ${fmtDay(since[m])} dan beri` : NO_DATA)
/** O‘qib chiqish maxraji shu kundan: read_complete yig‘ila boshlagan kun (davr boshidan oldin bo‘lmasa). */
export const readBaseFrom = (since: SinceMap, from: string): string => (since.read_complete && since.read_complete > from ? since.read_complete : from)

// ── SQL agregat qatorlari → maqola bo‘yicha ──

/** SQL: GROUP BY metric, dim1, dim2, dim3 natijasi. nb — read_complete boshlangan kundan keyingi son (faqat pageview uchun kerak). */
export type AggRow = { metric: string; dim1: string; dim2: string; dim3: string; n: number; nb?: number }

/** Qatordan maqola ID, til va kalit (manba / joylashuv / tarmoq / holat). Maqolaga tegishli bo‘lmasa null. */
export function normalizeRow(r: AggRow): { metric: StatsMetric; article: string; locale: string; key: string } | null {
  switch (r.metric) {
    case 'pageview':
      return r.dim2 === 'article' && r.dim3 ? { metric: 'pageview', article: r.dim3, locale: r.dim1, key: '' } : null
    case 'markdown_fetch':
      return r.dim3 ? { metric: 'markdown_fetch', article: r.dim3, locale: r.dim2, key: r.dim1 } : null
    case 'read_complete':
    case 'rec_click':
      return r.dim1 ? { metric: r.metric, article: r.dim1, locale: r.dim2, key: '' } : null
    case 'article_landing':
    case 'article_cta_view':
    case 'article_cta_click':
    case 'share_click':
      return r.dim1 ? { metric: r.metric, article: r.dim1, locale: r.dim3, key: r.dim2 } : null
    default:
      return null
  }
}

export type ArticleAgg = {
  id: string
  views: Record<StatsLocale | 'total', number>
  /** read_complete yig‘ila boshlagan kundan keyingi ko‘rishlar (o‘qib chiqish % maxraji). */
  readBase: number
  readComplete: number
  ctaViews: number
  ctaClicks: number
  shares: number
  rec: number
  /** `${kanal}:${manba}` → son */
  sources: Record<string, number>
  /** joylashuv → ko‘rinish / bosish */
  cta: Record<string, { views: number; clicks: number }>
  /** tarmoq → son */
  shareBy: Record<string, number>
  /** '200' | '304' | '404' → son */
  markdown: Record<string, number>
}

export const emptyAgg = (id: string): ArticleAgg => ({
  id,
  views: { uz: 0, ru: 0, en: 0, total: 0 },
  readBase: 0,
  readComplete: 0,
  ctaViews: 0,
  ctaClicks: 0,
  shares: 0,
  rec: 0,
  sources: {},
  cta: {},
  shareBy: {},
  markdown: {},
})

const inc = (o: Record<string, number>, k: string, n: number) => {
  o[k] = (o[k] ?? 0) + n
}

/** Agregat qatorlarni maqola bo‘yicha yig‘adi; locale ≠ 'all' bo‘lsa faqat shu til. */
export function foldArticles(rows: AggRow[], locale: StatsLocale | 'all' = 'all'): Map<string, ArticleAgg> {
  const out = new Map<string, ArticleAgg>()
  for (const r of rows) {
    const x = normalizeRow(r)
    if (!x) continue
    if (locale !== 'all' && x.locale !== locale) continue
    const n = Number(r.n) || 0
    const a = out.get(x.article) ?? emptyAgg(x.article)
    out.set(x.article, a)
    switch (x.metric) {
      case 'pageview':
        a.views.total += n
        if ((STATS_LOCALES as readonly string[]).includes(x.locale)) a.views[x.locale as StatsLocale] += n
        a.readBase += Number(r.nb ?? 0) || 0
        break
      case 'read_complete':
        a.readComplete += n
        break
      case 'article_cta_view':
        a.ctaViews += n
        a.cta[x.key] = { views: (a.cta[x.key]?.views ?? 0) + n, clicks: a.cta[x.key]?.clicks ?? 0 }
        break
      case 'article_cta_click':
        a.ctaClicks += n
        a.cta[x.key] = { views: a.cta[x.key]?.views ?? 0, clicks: (a.cta[x.key]?.clicks ?? 0) + n }
        break
      case 'share_click':
        a.shares += n
        inc(a.shareBy, x.key, n)
        break
      case 'article_landing':
        inc(a.sources, x.key, n)
        break
      case 'rec_click':
        a.rec += n
        break
      case 'markdown_fetch':
        inc(a.markdown, x.key, n)
        break
    }
  }
  return out
}

/** Bir nechta maqola yig‘indisi (jami plitkalar uchun). `ids` berilsa — faqat shular. */
export function sumAggs(aggs: Iterable<ArticleAgg>, ids?: Set<string>): ArticleAgg {
  const t = emptyAgg('total')
  for (const a of aggs) {
    if (ids && !ids.has(a.id)) continue
    for (const k of [...STATS_LOCALES, 'total'] as const) t.views[k] += a.views[k]
    t.readBase += a.readBase
    t.readComplete += a.readComplete
    t.ctaViews += a.ctaViews
    t.ctaClicks += a.ctaClicks
    t.shares += a.shares
    t.rec += a.rec
    for (const [k, n] of Object.entries(a.sources)) inc(t.sources, k, n)
    for (const [k, n] of Object.entries(a.shareBy)) inc(t.shareBy, k, n)
    for (const [k, n] of Object.entries(a.markdown)) inc(t.markdown, k, n)
    for (const [k, c] of Object.entries(a.cta)) t.cta[k] = { views: (t.cta[k]?.views ?? 0) + c.views, clicks: (t.cta[k]?.clicks ?? 0) + c.clicks }
  }
  return t
}

/** Kanal bo‘yicha kirishlar (ai, search, …). */
export function channelTotal(sources: Record<string, number>, channel: string): number {
  let s = 0
  for (const [k, n] of Object.entries(sources)) if (k.split(':')[0] === channel) s += n
  return s
}

/** Eng ko‘p kirish bergan `kanal:manba` (teng bo‘lsa — alifbo bo‘yicha birinchisi); yo‘q bo‘lsa null. */
export function topSource(sources: Record<string, number>): string | null {
  let best: [string, number] | null = null
  for (const [k, n] of Object.entries(sources)) {
    if (n <= 0) continue
    if (!best || n > best[1] || (n === best[1] && k < best[0])) best = [k, n]
  }
  return best?.[0] ?? null
}

export const CHANNEL_LABELS: Record<string, string> = { ai: 'AI', search: 'Qidiruv', social: 'Ijtimoiy tarmoq', direct: 'To‘g‘ridan', other: 'Boshqa' }
export const PLACEMENT_LABELS: Record<string, string> = {
  top_banner: 'Yuqori banner',
  article_rail: 'Maqola yon paneli',
  article_end: 'Maqola oxiri',
  footer: 'Sayt pasti (footer)',
}
export const SHARE_LABELS: Record<string, string> = { telegram: 'Telegram', linkedin: 'LinkedIn', copy: 'Havolani nusxalash', instagram: 'Instagram' }

/** `ai:chatgpt` → “AI · chatgpt”; `direct:direct` → “To‘g‘ridan”. */
export function sourceLabel(key: string | null): string {
  if (!key) return '—'
  const [ch = '', src = ''] = key.split(':')
  const c = CHANNEL_LABELS[ch] ?? ch
  if (!src || src === ch) return c
  return `${c} · ${src === 'unknown' ? 'noma’lum' : src}`
}

// ── Maqolalar jadvali ──

export type ArticleInfo = {
  id: string
  /** CMS’da topildimi (o‘chirilgan maqola ma’lumoti qolgan bo‘lishi mumkin). */
  found: boolean
  title: string
  sectionId: string
  sectionName: string
  sectionKey: string
  publishedAt: string | null
  authors: string[]
  status: string
  slugs: Partial<Record<StatsLocale, string>>
  liveLocales: StatsLocale[]
}

export type StatsRow = ArticleInfo & {
  /** Til filtridan qat’i nazar ko‘rishlar (UZ/RU/EN ustunlari). */
  byLocale: Record<StatsLocale | 'total', number>
  /** Tanlangan til bo‘yicha yig‘indi. */
  agg: ArticleAgg
  read: Ratio | null
  ctr: Ratio | null
  top: string | null
}

/** Mavjud metrikalarga qarab nisbatlar: metrika yig‘ilmagan bo‘lsa null (“Ma’lumot yo‘q”). */
export function buildRow(info: ArticleInfo, agg: ArticleAgg, all: ArticleAgg, since: SinceMap, to: string): StatsRow {
  return {
    ...info,
    byLocale: { ...all.views },
    agg,
    read: hasData(since, 'read_complete', to) ? ratio(agg.readComplete, agg.readBase) : null,
    ctr: hasData(since, 'article_cta_view', to) ? ratio(agg.ctaClicks, agg.ctaViews) : null,
    top: topSource(agg.sources),
  }
}

const sortValue = (r: StatsRow, k: SortKey): number | string | null => {
  switch (k) {
    case 'title':
      return r.title.toLocaleLowerCase('uz')
    case 'section':
      return r.sectionName.toLocaleLowerCase('uz') || null
    case 'date':
      return r.publishedAt
    case 'views':
      return r.agg.views.total
    case 'uz':
    case 'ru':
    case 'en':
      return r.byLocale[k]
    case 'read':
      return r.read?.value ?? null
    case 'cta':
      return r.agg.ctaClicks
    case 'share':
      return r.agg.shares
    case 'source':
      return r.top
    case 'rec':
      return r.agg.rec
  }
}

/** Ustun bo‘yicha saralash; bo‘sh qiymatlar (N/A, sana yo‘q) doim oxirida; teng bo‘lsa — yangi sana, keyin ID. */
export function sortRows(rows: StatsRow[], key: SortKey, dir: SortDir): StatsRow[] {
  const mul = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const x = sortValue(a, key)
    const y = sortValue(b, key)
    if (x == null && y != null) return 1
    if (y == null && x != null) return -1
    if (x != null && y != null && x !== y) {
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'uz')
      if (c) return c * mul
    }
    const da = a.publishedAt ?? ''
    const db = b.publishedAt ?? ''
    if (da !== db) return da < db ? 1 : -1
    return Number(b.id) - Number(a.id)
  })
}

// ── Kunlik qator ──

export type DayPoint = { day: string; n: number }

/**
 * Kunlik qator: ma’lumot boshlangan kundan (since) yoki davr boshidan (qaysi biri keyin bo‘lsa) davr oxirigacha,
 * bo‘sh kunlar 0 bilan. since yo‘q yoki davrdan keyin — bo‘sh massiv (“Ma’lumot yo‘q”).
 */
export function fillDays(points: DayPoint[], from: string, to: string, since: string | null | undefined): DayPoint[] {
  if (!since || since > to) return []
  const start = since > from ? since : from
  const by = new Map(points.map((p) => [p.day, Number(p.n) || 0]))
  const out: DayPoint[] = []
  for (let d = start; d <= to; d = addDays(d, 1)) out.push({ day: d, n: by.get(d) ?? 0 })
  return out
}

// ── CSV ──

export const STATS_CSV_HEADER = [
  'articleId', 'title', 'section', 'publishedAt', 'authors', 'status', 'from', 'to', 'locale',
  'views', 'viewsUz', 'viewsRu', 'viewsEn', 'readComplete', 'readBaseViews', 'readRatePct',
  'ctaViews', 'ctaClicks', 'ctaCtrPct', 'shares', 'topSource', 'aiLandings', 'searchLandings', 'recClicks',
]

const pctCell = (r: Ratio | null): string | number => (r == null ? '' : r.value == null ? NA : Math.round(r.value * 1000) / 10)

/**
 * CSV qatorlari (toCsv bilan). Yig‘ilmagan metrika — bo‘sh katak (0 emas); maxraj 0 — “N/A”.
 */
export function statsCsvRows(rows: StatsRow[], f: StatsFilters, since: SinceMap): unknown[][] {
  const has = (m: StatsMetric) => hasData(since, m, f.to)
  const v = (m: StatsMetric, n: number) => (has(m) ? n : '')
  return rows.map((r) => [
    r.id,
    r.title,
    r.sectionName,
    r.publishedAt ?? '',
    r.authors.join('; '),
    r.found ? r.status : 'not_found',
    f.from,
    f.to,
    f.locale,
    v('pageview', r.agg.views.total),
    v('pageview', r.byLocale.uz),
    v('pageview', r.byLocale.ru),
    v('pageview', r.byLocale.en),
    v('read_complete', r.agg.readComplete),
    v('read_complete', r.agg.readBase),
    pctCell(r.read),
    v('article_cta_view', r.agg.ctaViews),
    v('article_cta_click', r.agg.ctaClicks),
    pctCell(r.ctr),
    v('share_click', r.agg.shares),
    has('article_landing') ? (r.top ?? '') : '',
    v('article_landing', channelTotal(r.agg.sources, 'ai')),
    v('article_landing', channelTotal(r.agg.sources, 'search')),
    v('rec_click', r.agg.rec),
  ])
}
