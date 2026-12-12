import 'server-only'

import type { Where } from 'payload'

import type { Article, Organization, Source } from '@/payload-types'

import { isLiveIn, payloadClient } from '../articles'
import { getDatasets, type DataSet } from '../datasets'
import { resolveEntity } from '../entity-resolve'
import type { Locale } from '../i18n'
import { href } from '../routes'
import { RESULT_TYPES, runSearch, type ResultType } from '../search'

import { SEARCH_TYPES } from './constants'
import { paginate, type Pagination } from './params'
import { badRequest } from './respond'
import type { ObservationInput, VersionInfo } from './serialize'

/**
 * Public Data API ma’lumot qatlami. Faqat nashr qilingan ma’lumot: drafts bor kolleksiyalarda `draft: false` va
 * `_status: published` aniq filtr sifatida, maqolalarda qo‘shimcha `isLiveIn(locale)`; datasetlar — faqat ochiq litsenziya.
 */

// search.ts bilan moslik (tip darajasida, ikki tomonlama).
const _a: readonly ResultType[] = SEARCH_TYPES
const _b: readonly (typeof SEARCH_TYPES)[number][] = RESULT_TYPES
void _a
void _b

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))
const published: Where = { _status: { equals: 'published' } }

// ——— Maqolalar ———

export type ArticleFilters = { section: string | null; topic: string | null; entity: string | null; from: string | null; to: string | null }

export async function listArticles(locale: Locale, f: ArticleFilters, p: Pagination) {
  const payload = await payloadClient()
  const and: Where[] = [published, { liveLocales: { in: [locale] } }]
  if (f.section) and.push({ 'section.key': { equals: f.section } })
  if (f.topic) and.push({ 'topics.slug': { equals: f.topic } })
  if (f.entity) and.push({ 'organizations.slug': { equals: f.entity } })
  // Sanalar Asia/Samarkand kuni bo‘yicha (sayt va Markdown bilan bir xil).
  if (f.from) and.push({ publishedAt: { greater_than_equal: `${f.from}T00:00:00+05:00` } })
  if (f.to) and.push({ publishedAt: { less_than_equal: `${f.to}T23:59:59.999+05:00` } })
  const res = await payload.find({ collection: 'articles', locale, depth: 1, draft: false, page: p.page, limit: p.limit, sort: ['-publishedAt', 'id'], where: { and } })
  return { docs: res.docs.filter((a) => isLiveIn(a, locale)), total: res.totalDocs }
}

export async function getArticleById(locale: Locale, id: number): Promise<Article | null> {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'articles', locale, depth: 2, draft: false, limit: 1, pagination: false, where: { and: [published, { id: { equals: id } }, { liveLocales: { in: [locale] } }] } })
  const a = res.docs[0]
  return a && a._status === 'published' && isLiveIn(a, locale) ? a : null
}

// ——— Tashkilotlar ———

export async function listEntities(locale: Locale, f: { q: string | null; type: string | null }, p: Pagination) {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'organizations', locale, fallbackLocale: 'uz', depth: 0, pagination: false, sort: ['id'], where: f.type ? { type: { equals: f.type } } : undefined })
  let docs = res.docs.filter((o) => o.name && o.slug)
  if (f.q) {
    const names = await payload.find({
      collection: 'organizations',
      locale: 'all',
      depth: 0,
      pagination: false,
      select: { name: true, slug: true, legalName: true, brandName: true, aliases: true },
    })
    const ids = new Set(resolveEntity(f.q, names.docs as unknown as Parameters<typeof resolveEntity>[1]).map((e) => Number(e.id)))
    docs = docs.filter((o) => ids.has(o.id))
  }
  return paginate(docs, p)
}

export async function getEntity(locale: Locale, key: { id: number } | { slug: string }): Promise<Organization | null> {
  const payload = await payloadClient()
  const where: Where = 'id' in key ? { id: { equals: key.id } } : { slug: { equals: key.slug } }
  const res = await payload.find({ collection: 'organizations', locale, fallbackLocale: 'uz', depth: 1, limit: 1, pagination: false, where })
  const o = res.docs[0]
  return o && o.name && o.slug ? o : null
}

// ——— Puls Data ———

export const listDatasets = (locale: Locale) => getDatasets(locale)

export async function findDataset(locale: Locale, key: { id: number } | { slug: string }): Promise<DataSet | null> {
  const all = await getDatasets(locale)
  return all.find((d) => ('id' in key ? d.id === key.id : d.slug === key.slug)) ?? null
}

export async function datasetVersion(ds: DataSet): Promise<VersionInfo> {
  if (!ds.version) return null
  const payload = await payloadClient()
  const doc = await payload.findByID({ collection: 'datasets', id: ds.id, depth: 0, select: { currentVersion: true } })
  const vid = idOf(doc.currentVersion)
  if (!vid) return null
  const v = await payload.findByID({ collection: 'dataset-versions', id: vid, depth: 0, select: { version: true, status: true, approvedAt: true } })
  return v ? { id: v.id, version: v.version ?? null, status: v.status, approvedAt: v.approvedAt ?? null } : null
}

/**
 * Kuzatuvlar (JSON eksport bilan bir xil tanlov va tartib: to‘plam qatorlari × davrlar).
 * Joriy tasdiqlangan versiyadan — manba, joylashuv va izoh bilan; versiyasiz to‘plamda — eski qatorlardan, manbasiz.
 */
export async function datasetObservations(locale: Locale, ds: DataSet, f: { entities: string[]; from: string | null; to: string | null }): Promise<ObservationInput[]> {
  const known = new Set(ds.series.map((s) => s.slug))
  const unknown = f.entities.filter((e) => !known.has(e))
  if (unknown.length) throw badRequest(`Unknown entity for this dataset: ${unknown.join(', ')}.`, { param: 'entity', unknown, allowed: [...known] })
  for (const k of ['from', 'to'] as const) {
    const v = f[k]
    if (v && !ds.years.includes(v)) throw badRequest(`Invalid ${k}: expected one of the dataset periods.`, { param: k, allowed: ds.years })
  }
  if (f.from && f.to && f.from > f.to) throw badRequest('Invalid range: from is after to.', { param: 'from' })
  const series = ds.series.filter((s) => !f.entities.length || f.entities.includes(s.slug))
  const years = ds.years.filter((y) => (!f.from || y >= f.from) && (!f.to || y <= f.to))
  const payload = await payloadClient()
  const orgs = await payload.find({ collection: 'organizations', locale, fallbackLocale: 'uz', depth: 0, pagination: false, where: { slug: { in: series.map((s) => s.slug) } }, select: { slug: true, name: true } })
  const orgBySlug = new Map(orgs.docs.map((o) => [o.slug, o]))
  const entityOf = (slug: string, name: string) => ({ id: orgBySlug.get(slug)?.id ?? 0, slug, name: orgBySlug.get(slug)?.name ?? name })

  const version = await datasetVersion(ds)
  if (!version || version.status !== 'approved') {
    return series.flatMap((s) =>
      years.map((period) => {
        const v = s.values[ds.years.indexOf(period)]
        return { entity: entityOf(s.slug, s.name), period, value: typeof v === 'number' && Number.isFinite(v) ? v : null, unit: ds.unit, currency: ds.currency, source: null, locator: null, note: null }
      }),
    )
  }
  const res = await payload.find({ collection: 'observations', depth: 1, pagination: false, where: { version: { equals: version.id } } })
  const byKey = new Map(res.docs.map((o) => [`${typeof o.organization === 'object' ? o.organization.slug : ''}\u0000${o.period}`, o]))
  return series.flatMap((s) =>
    years.flatMap((period) => {
      const o = byKey.get(`${s.slug}\u0000${period}`)
      if (!o) return []
      return [
        {
          entity: entityOf(s.slug, s.name),
          period,
          value: typeof o.value === 'number' && Number.isFinite(o.value) ? o.value : null,
          unit: o.unit || ds.unit,
          currency: o.currency || ds.currency,
          source: o.sourceRef && typeof o.sourceRef === 'object' ? (o.sourceRef as Source) : null,
          locator: o.locator,
          note: o.note,
        },
      ]
    }),
  )
}

// ——— Hujjatlar ———

export type RegulationFilters = { docType: string | null; status: string | null; issuer: string | null }

export async function listRegulations(locale: Locale, f: RegulationFilters, p: Pagination) {
  const payload = await payloadClient()
  const and: Where[] = [published, { title: { exists: true } }]
  if (f.docType) and.push({ docType: { equals: f.docType } })
  if (f.status) and.push({ status: { equals: f.status } })
  if (f.issuer) and.push({ 'issuer.slug': { equals: f.issuer } })
  const res = await payload.find({ collection: 'regulations', locale, fallbackLocale: false, depth: 1, draft: false, page: p.page, limit: p.limit, sort: ['id'], where: { and } })
  return { docs: res.docs.filter((r) => r._status === 'published' && r.title), total: res.totalDocs }
}

export async function getRegulation(locale: Locale, key: { id: number } | { slug: string }) {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'regulations',
    locale,
    fallbackLocale: false,
    depth: 1,
    draft: false,
    limit: 1,
    pagination: false,
    where: { and: [published, 'id' in key ? { id: { equals: key.id } } : { slug: { equals: key.slug } }] },
  })
  const r = res.docs[0]
  return r && r._status === 'published' && r.title ? r : null
}

// ——— Qidiruv ———

export async function search(locale: Locale, q: string, type: string | null) {
  const [{ results }, datasets] = await Promise.all([runSearch(locale, { q, type: type ?? '', entity: '', from: '', to: '', category: '', genre: '', lang: '' }), getDatasets(locale)])
  // Qidiruv indeksi barcha datasetlarni oladi; API faqat ochiq litsenziyalilarni ko‘rsatadi.
  const publicData = new Set(datasets.map((d) => href(locale, 'data', d.slug)))
  return results.filter((x) => x.type !== 'dataset' || publicData.has(x.url))
}
