import { sql } from '@payloadcms/db-postgres'
import type { Payload, Where } from 'payload'

import { tashkentDay } from '../analytics/metrics'
import { articleUrl } from '../qa/common'
import {
  addDays,
  ARTICLE_DIM1_METRICS,
  buildRow,
  emptyAgg,
  fillDays,
  foldArticles,
  hasData,
  isArticleId,
  readBaseFrom,
  sortRows,
  STATS_LOCALES,
  STATS_METRICS,
  sumAggs,
  type AggRow,
  type ArticleAgg,
  type ArticleInfo,
  type DayPoint,
  type SinceMap,
  type StatsFilters,
  type StatsLocale,
  type StatsMetric,
  type StatsRow,
} from './core'

/**
 * Admin “Statistika”: analytics_daily dan to‘g‘ridan SQL agregatsiya (GROUP BY, drizzle `sql` — barcha qiymatlar
 * parametr). Payload `find` faqat maqola / bo‘lim / muallif / SEO-GEO ma’lumoti uchun (analytics qatorlari emas).
 * Chaqiruvchi rolni (canSeeQa) oldindan tekshiradi.
 */

type SQL = ReturnType<typeof sql>
type Db = { execute: (q: SQL) => Promise<{ rows?: Record<string, unknown>[] } | Record<string, unknown>[]> }
const dbOf = (payload: Payload): Db => (payload.db as unknown as { drizzle: Db }).drizzle

async function rowsOf(payload: Payload, q: SQL): Promise<Record<string, unknown>[]> {
  const res = await dbOf(payload).execute(q)
  return Array.isArray(res) ? res : (res.rows ?? [])
}

const s = (v: unknown) => (v == null ? '' : String(v))
const list = (xs: readonly string[]) => sql.join(xs.map((x) => sql`${x}`), sql`, `)

/** Har metrika uchun birinchi yozuv kuni (pageview — faqat maqola sahifasi). */
export async function loadSince(payload: Payload): Promise<SinceMap> {
  const rows = await rowsOf(
    payload,
    sql`SELECT "metric", MIN("day") AS "since" FROM "analytics_daily"
        WHERE "metric" IN (${list(STATS_METRICS)}) AND ("metric" <> 'pageview' OR ("dim2" = 'article' AND "dim3" <> ''))
        GROUP BY "metric"`,
  )
  const out: SinceMap = {}
  for (const r of rows) out[s(r.metric) as StatsMetric] = s(r.since)
  return out
}

/**
 * Davr ichidagi maqola metrikalari: GROUP BY metric, dim1, dim2, dim3. `ids` berilsa — faqat shu maqolalar
 * (bo‘sh massiv → so‘rovsiz bo‘sh natija). nb — readFrom kunidan keyingi son (o‘qib chiqish maxraji uchun).
 */
export async function loadAggRows(payload: Payload, from: string, to: string, readFrom: string, ids: string[] | null, withMarkdown = false): Promise<AggRow[]> {
  if (ids && !ids.length) return []
  const pvIds = ids ? sql` AND "dim3" IN (${list(ids)})` : sql``
  const d1Ids = ids ? sql` AND "dim1" IN (${list(ids)})` : sql``
  const md = withMarkdown ? sql` OR ("metric" = 'markdown_fetch' AND "dim3" <> ''${pvIds})` : sql``
  const rows = await rowsOf(
    payload,
    sql`SELECT "metric", "dim1", "dim2", "dim3", SUM("count")::bigint AS "n",
          COALESCE(SUM("count") FILTER (WHERE "day" >= ${readFrom}), 0)::bigint AS "nb"
        FROM "analytics_daily"
        WHERE "day" >= ${from} AND "day" <= ${to} AND (
          ("metric" = 'pageview' AND "dim2" = 'article' AND "dim3" <> ''${pvIds})
          OR ("metric" IN (${list(ARTICLE_DIM1_METRICS)})${d1Ids})${md}
        )
        GROUP BY "metric", "dim1", "dim2", "dim3"`,
  )
  return rows.map((r) => ({ metric: s(r.metric), dim1: s(r.dim1), dim2: s(r.dim2), dim3: s(r.dim3), n: Number(r.n) || 0, nb: Number(r.nb) || 0 }))
}

/** Kunlik maqola ko‘rishlari (GROUP BY day). */
export async function loadDailyViews(payload: Payload, from: string, to: string, locale: StatsFilters['locale'], ids: string[] | null): Promise<DayPoint[]> {
  if (ids && !ids.length) return []
  const rows = await rowsOf(
    payload,
    sql`SELECT "day", SUM("count")::bigint AS "n" FROM "analytics_daily"
        WHERE "metric" = 'pageview' AND "dim2" = 'article' AND "dim3" <> '' AND "day" >= ${from} AND "day" <= ${to}
        ${locale === 'all' ? sql`` : sql`AND "dim1" = ${locale}`}
        ${ids ? sql`AND "dim3" IN (${list(ids)})` : sql``}
        GROUP BY "day" ORDER BY "day"`,
  )
  return rows.map((r) => ({ day: s(r.day), n: Number(r.n) || 0 }))
}

// ── Payload: maqola, bo‘lim, muallif ma’lumoti ──

type LocMap = Partial<Record<StatsLocale, string | null>> | string | null | undefined
const pick = (v: LocMap): string => {
  if (v == null) return ''
  if (typeof v === 'string') return v
  for (const l of STATS_LOCALES) if (v[l]) return String(v[l])
  return ''
}
const relId = (r: unknown): string => (r && typeof r === 'object' ? s((r as { id?: unknown }).id) : s(r))

export type Option = { id: string; name: string; key?: string }
export type StatsOptions = { sections: Option[]; authors: Option[] }

export async function loadOptions(payload: Payload): Promise<StatsOptions> {
  const [sec, au] = await Promise.all([
    payload.find({ collection: 'sections', locale: 'all', depth: 0, limit: 0, pagination: false, overrideAccess: true, select: { name: true, key: true, order: true }, sort: 'order' } as never),
    payload.find({ collection: 'authors', locale: 'all', depth: 0, limit: 0, pagination: false, overrideAccess: true, select: { name: true } } as never),
  ])
  const sections = (sec.docs as { id: unknown; name?: LocMap; key?: string }[]).map((d) => ({ id: s(d.id), name: pick(d.name) || s(d.key), key: d.key }))
  const authors = (au.docs as { id: unknown; name?: LocMap }[]).map((d) => ({ id: s(d.id), name: pick(d.name) || `#${s(d.id)}` })).sort((a, b) => a.name.localeCompare(b.name, 'uz'))
  return { sections, authors }
}

type ArticleDoc = {
  id: unknown
  title?: LocMap
  slug?: LocMap
  section?: unknown
  authors?: unknown[] | null
  publishedAt?: string | null
  _status?: string | null
  liveLocales?: string[] | null
}

const ARTICLE_SELECT = { title: true, slug: true, section: true, authors: true, publishedAt: true, _status: true, liveLocales: true }

function infoOf(d: ArticleDoc, o: StatsOptions): ArticleInfo {
  const sectionId = relId(d.section)
  const sec = o.sections.find((x) => x.id === sectionId)
  const slugs: Partial<Record<StatsLocale, string>> = {}
  for (const l of STATS_LOCALES) {
    const v = d.slug && typeof d.slug === 'object' ? d.slug[l] : l === 'uz' ? d.slug : null
    if (v) slugs[l] = String(v)
  }
  return {
    id: s(d.id),
    found: true,
    title: pick(d.title) || `#${s(d.id)}`,
    sectionId,
    sectionName: sec?.name ?? '',
    sectionKey: sec?.key ?? '',
    publishedAt: d.publishedAt ?? null,
    authors: (d.authors ?? []).map((a) => o.authors.find((x) => x.id === relId(a))?.name ?? `#${relId(a)}`),
    status: d._status ?? '',
    slugs,
    liveLocales: STATS_LOCALES.filter((l) => (d.liveLocales ?? []).includes(l)),
  }
}

export const missingInfo = (id: string): ArticleInfo => ({ id, found: false, title: `#${id} (CMS’da topilmadi)`, sectionId: '', sectionName: '', sectionKey: '', publishedAt: null, authors: [], status: '', slugs: {}, liveLocales: [] })

/** Ochiq (public) URL’lar — faqat nashr qilingan tillar. */
export function publicUrls(a: ArticleInfo): { locale: StatsLocale; url: string }[] {
  const out: { locale: StatsLocale; url: string }[] = []
  for (const l of a.liveLocales) {
    const u = articleUrl(l, a.sectionKey || undefined, a.slugs[l])
    if (u) out.push({ locale: l, url: u })
  }
  return out
}

// ── Ro‘yxat sahifasi ──

export type StatsReport = {
  filters: StatsFilters
  generatedAt: string
  since: SinceMap
  readFrom: string
  options: StatsOptions
  totals: ArticleAgg
  daily: DayPoint[]
  rows: StatsRow[]
}

/**
 * Ro‘yxat: jami plitkalar, kunlik qator, maqolalar jadvali. Bo‘lim/muallif filtri bo‘lsa — avval mos maqolalar (bitta
 * `find`), keyin SQL shu ID’lar bilan; bo‘lmasa — avval SQL, keyin nashr qilinganlar + ma’lumoti borlar (bitta `find`).
 */
export async function loadStatsReport(payload: Payload, f: StatsFilters): Promise<StatsReport> {
  const [since, options] = await Promise.all([loadSince(payload), loadOptions(payload)])
  const readFrom = readBaseFrom(since, f.from)
  const filtered = !!(f.section || f.author)
  const cond: Where[] = []
  if (f.section) cond.push({ section: { equals: Number(f.section) } })
  if (f.author) cond.push({ authors: { contains: Number(f.author) } })

  let docs: ArticleDoc[] = []
  let ids: string[] | null = null
  if (filtered) {
    docs = (await payload.find({ collection: 'articles', where: { and: cond }, locale: 'all', depth: 0, limit: 0, pagination: false, overrideAccess: true, select: ARTICLE_SELECT } as never)).docs as ArticleDoc[]
    ids = docs.map((d) => s(d.id))
  }
  const [aggRows, dailyRaw] = await Promise.all([loadAggRows(payload, f.from, f.to, readFrom, ids), loadDailyViews(payload, f.from, f.to, f.locale, ids)])
  const all = foldArticles(aggRows, 'all')
  const byLoc = f.locale === 'all' ? all : foldArticles(aggRows, f.locale)
  if (!filtered) {
    const dataIds = [...all.keys()].filter(isArticleId).map(Number)
    const or: Where[] = [{ _status: { equals: 'published' } }]
    if (dataIds.length) or.push({ id: { in: dataIds } })
    docs = (await payload.find({ collection: 'articles', where: { or }, locale: 'all', depth: 0, limit: 0, pagination: false, overrideAccess: true, select: ARTICLE_SELECT } as never)).docs as ArticleDoc[]
  }
  const infos = new Map(docs.map((d) => [s(d.id), infoOf(d, options)]))
  const rowIds = new Set<string>()
  for (const d of docs) if (d._status === 'published' || all.has(s(d.id))) rowIds.add(s(d.id))
  if (!filtered) for (const id of all.keys()) rowIds.add(id)
  const rows = [...rowIds].map((id) => buildRow(infos.get(id) ?? missingInfo(id), byLoc.get(id) ?? emptyAgg(id), all.get(id) ?? emptyAgg(id), since, f.to))
  return {
    filters: f,
    generatedAt: new Date().toISOString(),
    since,
    readFrom,
    options,
    totals: sumAggs(byLoc.values()),
    daily: fillDays(dailyRaw, f.from, f.to, since.pageview),
    rows: sortRows(rows, f.sort, f.dir),
  }
}

// ── Maqola sahifasi ──

export type AuditScore = { locale: StatsLocale; autoSeo: number | null; autoGeo: number | null; editorSeo: number | null; editorGeo: number | null; result: string; at: string | null }

export type ArticleReport = {
  filters: StatsFilters
  generatedAt: string
  since: SinceMap
  readFrom: string
  info: ArticleInfo
  /** Tanlangan til bo‘yicha. */
  agg: ArticleAgg
  /** Har til bo‘yicha (til filtridan qat’i nazar). */
  perLocale: Record<StatsLocale, ArticleAgg>
  daily: DayPoint[]
  audits: AuditScore[]
}

/** Bitta maqola. ID raqam emas bo‘lsa — null (chaqiruvchi aniq xabar chiqaradi). */
export async function loadArticleReport(payload: Payload, id: string, f: StatsFilters): Promise<ArticleReport | null> {
  if (!isArticleId(id)) return null
  const [since, options, doc, audits] = await Promise.all([
    loadSince(payload),
    loadOptions(payload),
    payload.findByID({ collection: 'articles', id: Number(id), locale: 'all', depth: 0, overrideAccess: true, disableErrors: true, select: ARTICLE_SELECT } as never) as Promise<ArticleDoc | null>,
    payload.find({
      collection: 'seo-geo-audits',
      where: { article: { equals: Number(id) } },
      sort: '-createdAt',
      depth: 0,
      limit: 60,
      overrideAccess: true,
      select: { locale: true, autoSeo: true, autoGeo: true, editorSeo: true, editorGeo: true, result: true, createdAt: true },
    } as never),
  ])
  const readFrom = readBaseFrom(since, f.from)
  const [aggRows, dailyRaw] = await Promise.all([loadAggRows(payload, f.from, f.to, readFrom, [id], true), loadDailyViews(payload, f.from, f.to, f.locale, [id])])
  const latest = new Map<StatsLocale, AuditScore>()
  for (const a of audits.docs as { locale?: string; autoSeo?: number | null; autoGeo?: number | null; editorSeo?: number | null; editorGeo?: number | null; result?: string; createdAt?: string }[]) {
    const l = a.locale as StatsLocale
    if (!(STATS_LOCALES as readonly string[]).includes(l) || latest.has(l)) continue
    latest.set(l, { locale: l, autoSeo: a.autoSeo ?? null, autoGeo: a.autoGeo ?? null, editorSeo: a.editorSeo ?? null, editorGeo: a.editorGeo ?? null, result: a.result ?? '', at: a.createdAt ?? null })
  }
  const pl = Object.fromEntries(STATS_LOCALES.map((l) => [l, foldArticles(aggRows, l).get(id) ?? emptyAgg(id)])) as Record<StatsLocale, ArticleAgg>
  return {
    filters: f,
    generatedAt: new Date().toISOString(),
    since,
    readFrom,
    info: doc ? infoOf(doc, options) : missingInfo(id),
    agg: foldArticles(aggRows, f.locale).get(id) ?? emptyAgg(id),
    perLocale: pl,
    daily: fillDays(dailyRaw, f.from, f.to, since.pageview),
    audits: STATS_LOCALES.flatMap((l) => (latest.has(l) ? [latest.get(l)!] : [])),
  }
}

// ── Dashboard kartasi va tahrir paneli (yengil so‘rovlar) ──

export type Summary30 = { from: string; to: string; since: SinceMap; totals: ArticleAgg }

export async function loadSummary30(payload: Payload): Promise<Summary30> {
  const to = tashkentDay()
  const from = addDays(to, -29)
  const since = await loadSince(payload)
  const rows = await loadAggRows(payload, from, to, readBaseFrom(since, from), null)
  return { from, to, since, totals: sumAggs(foldArticles(rows).values()) }
}

/** Tahrir paneli: maqolaning 30 kunlik ko‘rishlari (null — pageview hali yig‘ilmagan). Qisqa kesh: forma holati tez-tez qayta quriladi. */
const panelCache = new Map<string, { at: number; v: { views: number | null; from: string; to: string } }>()
export async function loadArticleViews30(payload: Payload, id: string): Promise<{ views: number | null; from: string; to: string }> {
  const hit = panelCache.get(id)
  if (hit && Date.now() - hit.at < 60_000) return hit.v
  const to = tashkentDay()
  const from = addDays(to, -29)
  const [r] = await rowsOf(
    payload,
    sql`SELECT
          (SELECT MIN("day") FROM "analytics_daily" WHERE "metric" = 'pageview' AND "dim2" = 'article' AND "dim3" <> '') AS "since",
          (SELECT COALESCE(SUM("count"), 0)::bigint FROM "analytics_daily"
            WHERE "metric" = 'pageview' AND "dim2" = 'article' AND "dim3" = ${id} AND "day" >= ${from} AND "day" <= ${to}) AS "n"`,
  )
  const since = s(r?.since)
  const v = { views: hasData({ pageview: since || undefined }, 'pageview', to) ? Number(r?.n) || 0 : null, from, to }
  if (panelCache.size > 500) panelCache.clear()
  panelCache.set(id, { at: Date.now(), v })
  return v
}
