import 'server-only'

import { cache } from 'react'

import type { Article, Dataset, DatasetVersion, Organization } from '@/payload-types'

import { isLiveIn, payloadClient } from './articles'
import { isPublicLicense, seriesFromObservations, type DataSet, type DerivedSeries } from './data-core'
import { computeDerived, DERIVED_UNIT } from './dataset-import'
import type { Locale } from './i18n'

export * from './data-core'

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

type ObsRow = { organization: number; period: string; value: number | null | undefined }

/** Joriy versiyalar kuzatuvlari (bitta so‘rov), versiya ID bo‘yicha. */
async function observationsByVersion(versionIds: number[]): Promise<Map<number, ObsRow[]>> {
  const out = new Map<number, ObsRow[]>()
  if (!versionIds.length) return out
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'observations', depth: 0, pagination: false, limit: 0, where: { version: { in: versionIds } }, sort: 'id' })
  for (const o of res.docs) {
    const v = idOf(o.version)
    if (!out.has(v)) out.set(v, [])
    out.get(v)!.push({ organization: idOf(o.organization), period: o.period, value: o.value })
  }
  return out
}

/**
 * Shu tilda nomi bor ochiq to‘plamlar, CMS’dagi tartibda. Tashkilot nomlari tarjimasi bo‘lmasa o‘zbekchasi (atoqli ot).
 * Qiymatlar — joriy tasdiqlangan versiya kuzatuvlaridan; versiya bo‘lmasa eski “Qatorlar”dan.
 * Cheklangan/ichki litsenziyali to‘plamlar public ro‘yxatga kirmaydi (sahifa, CSV, JSON — 404).
 */
export const getDatasets = cache(async (locale: Locale): Promise<DataSet[]> => {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'datasets', locale, depth: 0, limit: 100, sort: ['order', 'id'] })
  const docs = res.docs.filter((d) => d.name && d.unit && isPublicLicense(d.license))
  const versionIds = docs.map((d) => idOf(d.currentVersion)).filter((v): v is number => typeof v === 'number')
  const [obsByVersion, versions] = await Promise.all([
    observationsByVersion(versionIds),
    versionIds.length
      ? payload.find({ collection: 'dataset-versions', depth: 0, pagination: false, limit: 0, where: { id: { in: versionIds } } }).then((r) => r.docs)
      : Promise.resolve([] as DatasetVersion[]),
  ])
  const versionById = new Map(versions.map((v) => [v.id, v]))
  const orgIds = [
    ...new Set([
      ...docs.flatMap((d) => (d.series ?? []).map((s) => idOf(s.organization))),
      ...[...obsByVersion.values()].flatMap((rows) => rows.map((r) => r.organization)),
      ...docs.flatMap((d) => (d.derived ?? []).map((x) => idOf(x.organization)).filter(Boolean)),
    ]),
  ]
  const orgs = orgIds.length
    ? (await payload.find({ collection: 'organizations', locale, fallbackLocale: 'uz', depth: 0, limit: orgIds.length, where: { id: { in: orgIds } } })).docs
    : []
  const orgById = new Map<number, Organization>(orgs.map((o) => [o.id, o]))
  return docs.map((d: Dataset) => {
    const years = (d.periods ?? []).map((p) => p.label)
    const version = versionById.get(idOf(d.currentVersion))
    const obs = version?.status === 'approved' ? obsByVersion.get(version.id) : undefined
    const rawSeries = obs
      ? seriesFromObservations(
          years,
          (d.series ?? []).map((s) => ({ organization: idOf(s.organization), color: s.color })),
          obs,
        )
      : (d.series ?? []).map((s) => ({ organization: idOf(s.organization), color: s.color, values: (s.values ?? []).map(Number) }))
    const series = rawSeries.flatMap((s) => {
      const org = orgById.get(s.organization)
      return org ? [{ slug: org.slug, name: org.name, color: s.color, values: s.values }] : []
    })
    const derived = (d.derived ?? []).flatMap((x): DerivedSeries[] => {
      if (!x.label) return []
      const only = x.organization ? orgById.get(idOf(x.organization))?.slug : null
      if (x.organization && !only) return []
      const all = series.map((s) => s.values.map((v) => (Number.isFinite(v) ? v : null)))
      return series.flatMap((s, i) =>
        only && s.slug !== only
          ? []
          : [{ label: x.label, kind: x.kind, organization: s.slug, unit: x.unit || DERIVED_UNIT[x.kind], values: computeDerived(x.kind, { periodType: d.periodType, unit: d.unit, values: all[i], all }) }],
      )
    })
    return {
      id: d.id,
      slug: d.slug,
      name: d.name,
      description: d.description ?? '',
      unit: d.unit,
      currency: d.currency || null,
      periodType: d.periodType,
      standard: d.standard ?? '',
      years,
      series,
      method: d.method ?? '',
      isSample: !!d.isSample,
      doc: d.sourceDocument?.title
        ? { title: d.sourceDocument.title, date: d.sourceDocument.date ?? null, status: d.sourceDocument.status ?? '', url: d.sourceDocument.url || null }
        : null,
      articleIds: (d.articles ?? []).map(idOf),
      updatedAt: d.dataUpdatedAt,
      seoTitle: d.seoTitle ?? null,
      seoDescription: d.seoDescription ?? null,
      version: obs ? (version?.version ?? null) : null,
      license: d.license ?? 'cc-by-4.0',
      limitations: d.limitations ?? '',
      coverage: d.coverage ?? '',
      ...(derived.length ? { derived } : {}),
    }
  })
})

export type DatasetExportObservation = {
  organization: string
  period: string
  value: number | null
  unit: string
  currency: string | null
  source: { name: string; url: string } | null
  locator: string | null
}

/**
 * JSON eksport kuzatuvlari: joriy versiyadan (manba va joylashuv bilan); versiyasiz to‘plamda — eski qatorlardan, manbasiz.
 * Tartib: to‘plam qatorlari × davrlar.
 */
export async function getDatasetObservations(ds: DataSet): Promise<DatasetExportObservation[]> {
  const fromSeries = (): DatasetExportObservation[] =>
    ds.series.flatMap((s) =>
      ds.years.map((period, i) => ({
        organization: s.slug,
        period,
        value: Number.isFinite(s.values[i]) ? s.values[i] : null,
        unit: ds.unit,
        currency: ds.currency,
        source: null,
        locator: null,
      })),
    )
  if (!ds.version) return fromSeries()
  const payload = await payloadClient()
  const doc = await payload.findByID({ collection: 'datasets', id: ds.id, depth: 0 })
  const versionId = idOf(doc.currentVersion)
  if (!versionId) return fromSeries()
  const res = await payload.find({ collection: 'observations', depth: 1, pagination: false, limit: 0, where: { version: { equals: versionId } } })
  const byKey = new Map(res.docs.map((o) => [`${typeof o.organization === 'object' ? o.organization.slug : ''}\u0000${o.period}`, o]))
  return ds.series.flatMap((s) =>
    ds.years.flatMap((period) => {
      const o = byKey.get(`${s.slug}\u0000${period}`)
      if (!o) return []
      const src = o.sourceRef && typeof o.sourceRef === 'object' ? o.sourceRef : null
      return [
        {
          organization: s.slug,
          period,
          value: typeof o.value === 'number' && Number.isFinite(o.value) ? o.value : null,
          unit: o.unit || ds.unit,
          currency: o.currency || ds.currency,
          source: src ? { name: src.name, url: src.url } : null,
          locator: o.locator || null,
        },
      ]
    }),
  )
}

export async function getDataset(locale: Locale, slug: string): Promise<DataSet | null> {
  return (await getDatasets(locale)).find((d) => d.slug === slug) ?? null
}

/** To‘plamni tushuntiruvchi materiallar: shu tilda nashr qilinganlari, CMS’dagi tartibda. */
export async function getDatasetArticles(locale: Locale, ds: DataSet): Promise<Article[]> {
  if (!ds.articleIds.length) return []
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 1,
    limit: ds.articleIds.length,
    where: { and: [{ id: { in: ds.articleIds } }, { _status: { equals: 'published' } }] },
  })
  const byId = new Map(res.docs.map((a) => [a.id, a]))
  return ds.articleIds.map((id) => byId.get(id)).filter((a): a is Article => !!a && isLiveIn(a, locale))
}

