/**
 * GEO tahlil hisoblagichlari (PLAN.md 12.3 PR 12, GEO-05; addendum 8).
 * `analytics-daily` jadvali faqat kunlik agregat sonlarni saqlaydi: IP, User-Agent, cookie, qurilma ID
 * yoki to‘liq referrer URL hech qachon yozilmaydi. Har metrikada dim1/dim2/dim3 ma’nosi quyidagicha
 * (bo‘sh o‘lcham — '').
 *
 * - pageview        dim1 = locale, dim2 = sahifa turi (pageTypeOf; xom yo‘l emas), dim3 = maqola ID yoki ''
 * - landing         (tashqi referrer bilan kelgan pageview) dim1 = kanal (LANDING_CHANNELS), dim2 = manba (sources), dim3 = locale
 * - cta_view        dim1 = joylashuv (placement), dim2 = locale
 * - cta_click       dim1 = joylashuv (placement), dim2 = locale
 * - rec_click       dim1 = sahifadagi maqola ID, dim2 = locale
 * - markdown_fetch  dim1 = holat sinfi '200' | '304' | '404', dim2 = locale, dim3 = maqola ID yoki ''
 * - api_request     dim1 = endpoint nomi (articles, entities, …), dim2 = holat sinfi '2xx' | '4xx' | '429' | '5xx'
 * - crawl           (faqat log importidan) dim1 = bot (CRAWL_BOTS), dim2 = 'verified' | 'unverified',
 *                   dim3 = `${pathGroup}:${statusClass}` (pathGroup = sahifa turi yoki api/markdown/static/other)
 *
 * Maqola statistikasi (admin “Statistika”): faqat maqola sahifasidagi hodisalar, dim1 doim maqola ID.
 * - article_landing    dim1 = maqola ID, dim2 = `${kanal}:${manba}` (masalan ai:chatgpt), dim3 = locale
 * - article_cta_view   dim1 = maqola ID, dim2 = joylashuv (placement), dim3 = locale
 * - article_cta_click  dim1 = maqola ID, dim2 = joylashuv (placement), dim3 = locale
 * - share_click        dim1 = maqola ID, dim2 = tarmoq (SHARE_NETWORKS), dim3 = locale
 * - read_complete      dim1 = maqola ID, dim2 = locale (maqola oxiri — .p18-story-footer — ekranda ko‘rindi)
 *
 * Eslatma: citation (AI javobida havola) va referral (AI’dan kelgan tashrif) crawler so‘rovi bilan
 * aralashtirilmaydi; faqat User-Agent bo‘yicha aniqlangan bot hech qachon “verified” emas. Referrer’siz
 * AI trafigi to‘liq aniqlanmasligi mumkin (u `direct` ga tushadi).
 */

export const METRICS = [
  'pageview',
  'landing',
  'cta_view',
  'cta_click',
  'rec_click',
  'markdown_fetch',
  'api_request',
  'crawl',
  'article_landing',
  'article_cta_view',
  'article_cta_click',
  'share_click',
  'read_complete',
] as const
export type Metric = (typeof METRICS)[number]

export const METRIC_LABELS: Record<Metric, string> = {
  pageview: 'Sahifa ko‘rish',
  landing: 'Kirish (tashqi manbadan)',
  cta_view: 'CTA ko‘rindi',
  cta_click: 'CTA bosildi',
  rec_click: 'Tavsiya bosildi',
  markdown_fetch: 'Markdown so‘rovi',
  api_request: 'API so‘rovi',
  crawl: 'Crawler so‘rovi (log)',
  article_landing: 'Maqolaga kirish (manba)',
  article_cta_view: 'Maqolada CTA ko‘rindi',
  article_cta_click: 'Maqolada CTA bosildi',
  share_click: 'Ulashish bosildi',
  read_complete: 'Maqola oxirigacha o‘qildi',
}

/** Ulashish tugmalari (ShareBar: data-share / data-action). */
export const SHARE_NETWORKS = ['telegram', 'linkedin', 'copy', 'instagram'] as const
export type ShareNetwork = (typeof SHARE_NETWORKS)[number]

export const LANDING_CHANNELS = ['ai', 'search', 'social', 'other', 'direct'] as const
export type LandingChannel = (typeof LANDING_CHANNELS)[number]

export const AI_SOURCES = ['chatgpt', 'perplexity', 'gemini', 'copilot', 'claude', 'deepseek', 'grok', 'mistral', 'you'] as const
export const SEARCH_SOURCES = ['google', 'bing', 'yandex', 'duckduckgo', 'yahoo', 'ecosia', 'baidu', 'mail_ru'] as const
export const SOCIAL_SOURCES = ['telegram', 'facebook', 'instagram', 'x', 'linkedin', 'vk', 'ok', 'youtube', 'reddit', 'whatsapp', 'threads'] as const
export type LandingSource = (typeof AI_SOURCES)[number] | (typeof SEARCH_SOURCES)[number] | (typeof SOCIAL_SOURCES)[number] | 'unknown' | 'direct'

export const MARKDOWN_STATUS = ['200', '304', '404'] as const
export const API_STATUS = ['2xx', '4xx', '429', '5xx'] as const

export const CRAWL_BOTS = ['googlebot', 'bingbot', 'yandexbot', 'gptbot', 'oai-searchbot', 'chatgpt-user', 'claudebot', 'perplexitybot', 'applebot', 'other-bot'] as const
export type CrawlBot = (typeof CRAWL_BOTS)[number]
export const CRAWL_VERIFICATION = ['verified', 'unverified'] as const
export type CrawlVerification = (typeof CRAWL_VERIFICATION)[number]

/** Crawl yo‘l guruhlari: sahifa turlari (page-type.ts) + qo‘shimchalar. */
export const CRAWL_EXTRA_GROUPS = ['api', 'markdown', 'static', 'other'] as const

export type Dims = [dim1?: string, dim2?: string, dim3?: string]

/** Status kodi → API holat sinfi (429 alohida). */
export function apiStatusClass(status: number): (typeof API_STATUS)[number] {
  if (status === 429) return '429'
  if (status >= 500) return '5xx'
  if (status >= 400) return '4xx'
  return '2xx'
}

/** Crawl uchun umumiy holat sinfi: 2xx/3xx/4xx/5xx (304 alohida, 404 alohida). */
export function crawlStatusClass(status: number): string {
  if (status === 304 || status === 404 || status === 429) return String(status)
  if (status >= 500) return '5xx'
  if (status >= 400) return '4xx'
  if (status >= 300) return '3xx'
  if (status >= 200) return '2xx'
  return 'other'
}

export const ANALYTICS_TZ = 'Asia/Tashkent'
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: ANALYTICS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
/** Asia/Tashkent bo‘yicha sana: YYYY-MM-DD. */
export function tashkentDay(d: Date = new Date()): string {
  return dayFmt.format(d)
}

export type CountRow = { day: string; metric: Metric; dim1: string; dim2: string; dim3: string; count: number }

export function rowKey(r: Pick<CountRow, 'day' | 'metric' | 'dim1' | 'dim2' | 'dim3'>): string {
  return [r.day, r.metric, r.dim1, r.dim2, r.dim3].join('\u0001')
}
