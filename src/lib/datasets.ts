import 'server-only'

import { cache } from 'react'

import type { Article, Dataset, Organization } from '@/payload-types'

import { isLiveIn, payloadClient } from './articles'
import type { DataSet } from './data-core'
import type { Locale } from './i18n'

export * from './data-core'

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

/** Shu tilda nomi bor to‘plamlar, CMS’dagi tartibda. Tashkilot nomlari tarjimasi bo‘lmasa o‘zbekchasi (atoqli ot). */
export const getDatasets = cache(async (locale: Locale): Promise<DataSet[]> => {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'datasets', locale, depth: 0, limit: 100, sort: ['order', 'id'] })
  const docs = res.docs.filter((d) => d.name && d.unit)
  const orgIds = [...new Set(docs.flatMap((d) => (d.series ?? []).map((s) => idOf(s.organization))))]
  const orgs = orgIds.length
    ? (await payload.find({ collection: 'organizations', locale, fallbackLocale: 'uz', depth: 0, limit: orgIds.length, where: { id: { in: orgIds } } })).docs
    : []
  const orgById = new Map<number, Organization>(orgs.map((o) => [o.id, o]))
  return docs.map((d: Dataset) => ({
    id: d.id,
    slug: d.slug,
    name: d.name,
    description: d.description ?? '',
    unit: d.unit,
    currency: d.currency || null,
    periodType: d.periodType,
    standard: d.standard ?? '',
    years: (d.periods ?? []).map((p) => p.label),
    series: (d.series ?? []).flatMap((s) => {
      const org = orgById.get(idOf(s.organization))
      return org ? [{ slug: org.slug, name: org.name, color: s.color, values: (s.values ?? []).map(Number) }] : []
    }),
    method: d.method ?? '',
    isSample: !!d.isSample,
    doc: d.sourceDocument?.title
      ? { title: d.sourceDocument.title, date: d.sourceDocument.date ?? null, status: d.sourceDocument.status ?? '', url: d.sourceDocument.url || null }
      : null,
    articleIds: (d.articles ?? []).map(idOf),
    updatedAt: d.dataUpdatedAt,
    seoTitle: d.seoTitle ?? null,
    seoDescription: d.seoDescription ?? null,
  }))
})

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

