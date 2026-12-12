import type { Payload, PayloadRequest, Where } from 'payload'

import { tashkentDay } from '../analytics/metrics'
import { locales, type Locale } from '../i18n'
import { articleUrl } from '../qa/common'
import {
  aiCitationRate,
  aiReferralSessions,
  brandMentionRate,
  citationAccuracy,
  citationShare,
  contentFreshness,
  crawlStats,
  ctaStats,
  dailyTrends,
  filterAnalytics,
  filterRows,
  joinRows,
  markdownFetchRate,
  qaStats,
  registryProgress,
  reviewQueue,
  type AnalyticsRow,
  type AuditLike,
  type BenchRow,
  type FreshnessArticle,
  type GeoFilters,
  type KpiPrompt,
  type KpiResponse,
  type KpiRun,
} from './kpi'

/**
 * GEO Analytics ma’lumotini yig‘ish (server). So‘rovlar sahifalab olinadi va chegaralangan: PAGE_SIZE × MAX_PAGES dan
 * oshsa `truncated` da qayd etiladi va ekranda ko‘rsatiladi. Rol tekshiruvi chaqiruvchida (canSeeQa).
 */
export const PAGE_SIZE = 500
export const MAX_PAGES = 20

type FindArgs = Parameters<Payload['find']>[0]

async function findAll<T>(payload: Payload, req: PayloadRequest | undefined, args: Omit<FindArgs, 'page' | 'limit'>, label: string, truncated: string[]): Promise<T[]> {
  const out: T[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await payload.find({ ...args, page, limit: PAGE_SIZE, pagination: true, overrideAccess: true, req } as FindArgs)
    out.push(...(res.docs as T[]))
    if (!res.hasNextPage) return out
  }
  truncated.push(label)
  return out
}

const idOf = (v: unknown): number | string | null =>
  v && typeof v === 'object' ? ((v as { id?: number | string }).id ?? null) : ((v as number | string | null | undefined) ?? null)
const ids = (v: unknown): (number | string)[] => (Array.isArray(v) ? v.map(idOf).filter((x): x is number | string => x != null) : [])

type RawCitation = { id?: string; url?: string; isPuls?: boolean; review?: string; position?: number | null }
type RawResponse = { id: number; run?: unknown; prompt?: unknown; status?: string; answeredAt?: string | null; brandMentioned?: boolean | null; citations?: RawCitation[] | null; responseExcerpt?: string | null }

export type BenchData = {
  prompts: KpiPrompt[]
  runs: KpiRun[]
  responses: KpiResponse[]
  /** Eksport uchun javob parchalari (id → matn). */
  excerpts: Map<string, string>
  orgSlugs: string[]
  topicSlugs: string[]
}

/** Benchmark registri, run’lar va javoblar (filtrsiz). Tashkilot/mavzu ID’lari slug’ga aylantiriladi (mavzu — UZ slug). */
export async function loadBench(payload: Payload, req: PayloadRequest | undefined, truncated: string[]): Promise<BenchData> {
  const [prompts, runs, responses, orgs, topics] = await Promise.all([
    findAll<Record<string, unknown>>(payload, req, { collection: 'benchmark-prompts', depth: 0, sort: 'promptId' } as never, 'Benchmark promptlari', truncated),
    findAll<Record<string, unknown>>(payload, req, { collection: 'benchmark-runs', depth: 0, sort: '-startedAt' } as never, 'Benchmark o‘tkazishlari', truncated),
    findAll<RawResponse>(payload, req, { collection: 'benchmark-responses', depth: 0, sort: '-answeredAt' } as never, 'Benchmark javoblari', truncated),
    findAll<{ id: number; slug?: string }>(payload, req, { collection: 'organizations', depth: 0, select: { slug: true } } as never, 'Tashkilotlar', truncated),
    findAll<{ id: number; slug?: string }>(payload, req, { collection: 'topics', depth: 0, locale: 'uz', select: { slug: true } } as never, 'Mavzular', truncated),
  ])
  const orgSlug = new Map(orgs.map((o) => [String(o.id), o.slug ?? '']))
  const topicSlug = new Map(topics.map((t) => [String(t.id), t.slug ?? '']))
  const excerpts = new Map<string, string>()
  return {
    prompts: prompts.map((p) => ({
      id: p.id as number,
      promptId: String(p.promptId ?? ''),
      locale: String(p.locale ?? ''),
      category: (p.category as string) ?? null,
      entities: ids(p.entities).map((i) => orgSlug.get(String(i)) ?? String(i)),
      topics: ids(p.topics).map((i) => topicSlug.get(String(i)) ?? String(i)),
      targetUrls: ((p.targetUrls as { url?: string }[] | null) ?? []).map((t) => t.url ?? '').filter(Boolean),
      testGroup: (p.testGroup as string) ?? null,
      status: (p.status as string) ?? null,
    })),
    runs: runs.map((r) => ({
      id: r.id as number,
      label: (r.label as string) ?? null,
      platform: String(r.platform ?? ''),
      model: (r.model as string) ?? null,
      searchMode: (r.searchMode as string) ?? null,
      locale: (r.locale as string) ?? null,
      source: (r.source as string) ?? null,
      startedAt: (r.startedAt as string) ?? null,
    })),
    responses: responses.map((r) => {
      if (r.responseExcerpt) excerpts.set(String(r.id), r.responseExcerpt)
      return {
        id: r.id,
        run: idOf(r.run),
        prompt: idOf(r.prompt),
        status: r.status ?? 'valid',
        answeredAt: r.answeredAt ?? null,
        brandMentioned: !!r.brandMentioned,
        citations: (r.citations ?? []).map((c) => ({ id: c.id ?? null, url: c.url ?? '', isPuls: !!c.isPuls, review: c.review ?? 'unchecked', position: c.position ?? null })),
      }
    }),
    excerpts,
    orgSlugs: [...new Set(orgs.map((o) => o.slug ?? '').filter(Boolean))].sort(),
    topicSlugs: [...new Set(topics.map((t) => t.slug ?? '').filter(Boolean))].sort(),
  }
}

/** Kunlik hisoblagichlar davr ichida (ixtiyoriy metrika bilan). */
export async function loadAnalytics(payload: Payload, req: PayloadRequest | undefined, from: string, to: string, truncated: string[], metric?: string): Promise<AnalyticsRow[]> {
  const where: Where = { and: [{ day: { greater_than_equal: from } }, { day: { less_than_equal: to } }, ...(metric ? [{ metric: { equals: metric } }] : [])] }
  return findAll<AnalyticsRow>(
    payload,
    req,
    { collection: 'analytics-daily', where, depth: 0, sort: 'day', select: { day: true, metric: true, dim1: true, dim2: true, dim3: true, count: true } } as never,
    'Kunlik hisoblagichlar',
    truncated,
  )
}

async function firstDay(payload: Payload, req: PayloadRequest | undefined, where: Where): Promise<string | null> {
  const res = await payload.find({ collection: 'analytics-daily', where, sort: 'day', limit: 1, depth: 0, overrideAccess: true, req, select: { day: true } } as never)
  return ((res.docs[0] as { day?: string } | undefined)?.day as string) ?? null
}

export type DataSources = {
  siteEventsSince: string | null
  markdownApiSince: string | null
  crawlLastImport: string | null
  crawlImports: number
  runs: number
  responses: number
  runSources: Record<string, number>
}

export type GeoReport = {
  filters: GeoFilters
  generatedAt: string
  truncated: string[]
  sources: DataSources
  bench: { rows: BenchRow[]; total: number }
  kpi: {
    citationRate: ReturnType<typeof aiCitationRate>
    brandRate: ReturnType<typeof brandMentionRate>
    share: ReturnType<typeof citationShare>
    accuracy: ReturnType<typeof citationAccuracy>
    markdown: ReturnType<typeof markdownFetchRate>
    aiReferrals: number | null
    crawl: ReturnType<typeof crawlStats> | null
  }
  registry: ReturnType<typeof registryProgress>
  queue: ReturnType<typeof reviewQueue>
  trends: ReturnType<typeof dailyTrends>
  cta: ReturnType<typeof ctaStats>
  freshness: ReturnType<typeof contentFreshness>
  qa: ReturnType<typeof qaStats>
  options: { orgSlugs: string[]; topicSlugs: string[] }
}

type RawArticle = { id: number; title?: Partial<Record<Locale, string>> | null; slug?: Partial<Record<Locale, string>> | null; section?: unknown; publishedAt?: string | null; liveLocales?: string[] | null }

export async function loadGeoReport(payload: Payload, req: PayloadRequest | undefined, f: GeoFilters, now = new Date()): Promise<GeoReport> {
  const truncated: string[] = []
  const [bench, analytics, siteSince, mdSince, lastImport, audits, articles, sections] = await Promise.all([
    loadBench(payload, req, truncated),
    loadAnalytics(payload, req, f.from, f.to, truncated),
    firstDay(payload, req, { metric: { not_equals: 'crawl' } }),
    firstDay(payload, req, { metric: { in: ['markdown_fetch', 'api_request'] } }),
    payload.find({ collection: 'crawl-imports', sort: '-createdAt', limit: 1, depth: 0, overrideAccess: true, req, select: { createdAt: true } } as never),
    findAll<AuditLike>(
      payload,
      req,
      { collection: 'seo-geo-audits', depth: 0, sort: '-createdAt', select: { article: true, locale: true, result: true, autoSeo: true, autoGeo: true, createdAt: true } } as never,
      'SEO/GEO tekshiruvlari',
      truncated,
    ),
    findAll<RawArticle>(
      payload,
      req,
      { collection: 'articles', where: { _status: { equals: 'published' } }, locale: 'all', depth: 0, sort: '-publishedAt', select: { title: true, slug: true, section: true, publishedAt: true, liveLocales: true } } as never,
      'Nashr qilingan materiallar',
      truncated,
    ),
    findAll<{ id: number; key?: string }>(payload, req, { collection: 'sections', depth: 0, select: { key: true } } as never, 'Bo‘limlar', truncated),
  ])

  const all = joinRows(bench.responses, bench.prompts, bench.runs)
  const rows = filterRows(all, f)
  const an = filterAnalytics(analytics, f)
  const hasCrawlData = lastImport.totalDocs > 0
  const hasSiteData = !!siteSince

  // Freshness: nashr qilingan maqolalarning live til URL’lari ↔ filtrlangan javoblardagi Puls havolalari.
  const sectionKey = new Map(sections.map((s) => [String(s.id), s.key ?? '']))
  const freshArticles: FreshnessArticle[] = []
  for (const a of articles) {
    const live = (a.liveLocales?.length ? a.liveLocales : [...locales]) as Locale[]
    for (const l of live) {
      if (f.lang && l !== f.lang) continue
      const url = articleUrl(l, sectionKey.get(String(idOf(a.section))), a.slug?.[l] ?? undefined)
      if (!url || (f.url && !url.toLowerCase().includes(f.url.toLowerCase()))) continue
      freshArticles.push({ url, publishedAt: a.publishedAt ?? null, title: a.title?.[l] ?? a.title?.uz ?? `#${a.id}`, locale: l })
    }
  }
  const pulsCites = rows.filter((r) => r.response.status === 'valid').flatMap((r) => r.response.citations.filter((c) => c.isPuls).map((c) => ({ url: c.url, at: r.at })))

  const runSources: Record<string, number> = {}
  for (const r of bench.runs) runSources[r.source ?? 'manual-ui'] = (runSources[r.source ?? 'manual-ui'] ?? 0) + 1

  return {
    filters: f,
    generatedAt: now.toISOString(),
    truncated,
    sources: {
      siteEventsSince: siteSince,
      markdownApiSince: mdSince,
      crawlLastImport: ((lastImport.docs[0] as { createdAt?: string } | undefined)?.createdAt as string) ?? null,
      crawlImports: lastImport.totalDocs,
      runs: bench.runs.length,
      responses: bench.responses.length,
      runSources,
    },
    bench: { rows, total: all.length },
    kpi: {
      citationRate: aiCitationRate(rows),
      brandRate: brandMentionRate(rows),
      share: citationShare(rows),
      accuracy: citationAccuracy(rows),
      markdown: markdownFetchRate(an),
      aiReferrals: hasSiteData ? aiReferralSessions(an) : null,
      crawl: hasCrawlData ? crawlStats(an) : null,
    },
    registry: registryProgress(bench.prompts),
    queue: reviewQueue(rows),
    trends: dailyTrends(an),
    cta: ctaStats(an),
    freshness: contentFreshness(freshArticles, pulsCites),
    qa: qaStats(audits, f),
    options: { orgSlugs: bench.orgSlugs, topicSlugs: bench.topicSlugs },
  }
}

/** Dashboard kartasi uchun yengil sonlar. */
export async function loadGeoCounts(payload: Payload) {
  const count = (collection: 'benchmark-prompts' | 'benchmark-runs' | 'benchmark-responses', where?: Where) =>
    payload.count({ collection, where, overrideAccess: true }).then((r) => r.totalDocs)
  const [approved, drafts, runs, responses] = await Promise.all([
    count('benchmark-prompts', { status: { equals: 'approved' } }),
    count('benchmark-prompts', { status: { equals: 'draft' } }),
    count('benchmark-runs'),
    count('benchmark-responses'),
  ])
  return { approved, drafts, runs, responses, today: tashkentDay() }
}
