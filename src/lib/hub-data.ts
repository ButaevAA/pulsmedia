import 'server-only'

import type { Where } from 'payload'
import { cache } from 'react'

import type { Article, FinancialProduct, Organization, Regulation } from '@/payload-types'

import { isLiveIn, payloadClient } from './articles'
import { latestDate } from './feeds'
import { hubIndexable, hubSitemapUrls, LIST_SECTIONS, ORG_SECTION_TYPE, type HubPageRef, type ListSection, type OrgSection } from './hub'
import { locales, type Locale } from './i18n'
import { datasetVersion, listDatasets, listRegulations, type RegulationFilters } from './public-api/data'
import type { VersionInfo } from './public-api/serialize'
import type { DataSet } from './datasets'

/**
 * Knowledge Hub ma’lumot qatlami: faqat nashr qilingan yozuvlar (Public Data API bilan bir xil so‘rovlar —
 * public-api/data.ts qayta ishlatiladi). Hub o‘zi hech qanday faktni o‘zgartirmaydi va qo‘shmaydi.
 */

const published: Where = { _status: { equals: 'published' } }
const ALL = { page: 1, limit: 500 }

/** “Islomiy moliya” mavzusi (seed: Topics, o‘zbekcha slug). */
export const ISLAMIC_TOPIC_SLUG = 'islomiy-moliya'

export const articleDate = (a: Pick<Article, 'contentUpdatedAt' | 'publishedAt'>) => a.contentUpdatedAt || a.publishedAt || null
export const orgDate = (o: Pick<Organization, 'profileUpdatedAt' | 'updatedAt'>) => o.profileUpdatedAt || o.updatedAt || null

/** Tashkilotlar turi bo‘yicha (Public Data API /entities/ bilan bir xil tanlov; manba havolalari uchun depth 1). */
export const hubOrgs = cache(async (locale: Locale, section: OrgSection): Promise<Organization[]> => {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'organizations', locale, fallbackLocale: 'uz', depth: 1, pagination: false, sort: ['id'], where: { type: { equals: ORG_SECTION_TYPE[section] } } })
  return res.docs.filter((o) => o.name && o.slug)
})

export type HubDataset = { ds: DataSet; version: VersionInfo }

export const hubDatasets = cache(async (locale: Locale): Promise<HubDataset[]> => {
  const all = await listDatasets(locale)
  return Promise.all(all.map(async (ds) => ({ ds, version: await datasetVersion(ds).catch(() => null) })))
})

export const datasetDate = (d: HubDataset) => (d.version?.status === 'approved' && d.version.approvedAt) || d.ds.updatedAt || null

export async function hubRegulations(locale: Locale, f: RegulationFilters = { docType: null, status: null, issuer: null }): Promise<Regulation[]> {
  const { docs } = await listRegulations(locale, f, ALL)
  return docs
}

const liveArticles = async (locale: Locale, extra: Where[]): Promise<Article[]> => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 1,
    draft: false,
    pagination: false,
    sort: ['-publishedAt', 'id'],
    where: { and: [published, { liveLocales: { in: [locale] } }, ...extra] },
  })
  return res.docs.filter((a) => a._status === 'published' && isLiveIn(a, locale))
}

export const hubResearch = cache(async (locale: Locale) => liveArticles(locale, [{ format: { equals: 'research' } }]))

/** Tahririy savoli (intent) shu tilda to‘ldirilgan materiallar. */
export const hubQuestions = cache(async (locale: Locale) => (await liveArticles(locale, [{ intent: { exists: true } }])).filter((a) => !!a.intent?.trim()))

export type IslamicFinance = { articles: Article[]; products: FinancialProduct[]; regulations: Regulation[] }

export const hubIslamic = cache(async (locale: Locale): Promise<IslamicFinance> => {
  const payload = await payloadClient()
  const topic = await payload.find({ collection: 'topics', locale: 'uz', depth: 0, limit: 1, pagination: false, where: { slug: { equals: ISLAMIC_TOPIC_SLUG } } })
  const id = topic.docs[0]?.id
  const [articles, products, regulations] = await Promise.all([
    id ? liveArticles(locale, [{ topics: { in: [id] } }]) : Promise.resolve([]),
    payload
      .find({
        collection: 'financial-products',
        locale,
        fallbackLocale: false,
        depth: 1,
        draft: false,
        pagination: false,
        sort: ['id'],
        where: { and: [published, { or: [{ productType: { equals: 'islamic' } }, ...(id ? [{ topics: { in: [id] } }] : [])] }] },
      })
      .then((r) => r.docs.filter((p) => p._status === 'published' && p.name)),
    id
      ? payload
          .find({ collection: 'regulations', locale, fallbackLocale: false, depth: 1, draft: false, pagination: false, sort: ['id'], where: { and: [published, { title: { exists: true } }, { topics: { in: [id] } }] } })
          .then((r) => r.docs.filter((x) => x._status === 'published' && x.title))
      : Promise.resolve([]),
  ])
  return { articles, products, regulations }
})

export type SectionStat = { count: number; lastmod: string | null }

/** Bo‘lim statistikasi: yozuvlar soni va eng so‘nggi yangilanish sanasi (bosh sahifa, thin-qoidasi, hreflang, sitemap). */
export const sectionStat = cache(async (locale: Locale, section: ListSection): Promise<SectionStat> => {
  switch (section) {
    case 'banks':
    case 'fintech':
    case 'payments': {
      const orgs = await hubOrgs(locale, section)
      return { count: orgs.length, lastmod: latestDate(orgs.map(orgDate)) }
    }
    case 'statistics':
    case 'datasets': {
      const ds = await hubDatasets(locale)
      return { count: ds.length, lastmod: latestDate(ds.map(datasetDate)) }
    }
    case 'regulations': {
      const regs = await hubRegulations(locale)
      return { count: regs.length, lastmod: latestDate(regs.map((r) => r.updatedAt)) }
    }
    case 'islamic-finance': {
      const x = await hubIslamic(locale)
      return {
        count: x.articles.length + x.products.length + x.regulations.length,
        lastmod: latestDate([...x.articles.map(articleDate), ...x.products.map((p) => p.updatedAt), ...x.regulations.map((r) => r.updatedAt)]),
      }
    }
    case 'research': {
      const a = await hubResearch(locale)
      return { count: a.length, lastmod: latestDate(a.map(articleDate)) }
    }
    case 'questions': {
      const a = await hubQuestions(locale)
      return { count: a.length, lastmod: latestDate(a.map(articleDate)) }
    }
  }
})

/** Bosh sahifa “hajmi”: indekslanadigan ro‘yxat bo‘limlaridagi yozuvlar yig‘indisi. */
export const homeStat = cache(async (locale: Locale): Promise<SectionStat & { sections: Record<ListSection, SectionStat> }> => {
  const stats = await Promise.all(LIST_SECTIONS.map(async (s) => [s, await sectionStat(locale, s)] as const))
  const sections = Object.fromEntries(stats) as Record<ListSection, SectionStat>
  // statistics va datasets bir xil to‘plamlar: ikki marta sanalmaydi.
  const count = stats.filter(([s]) => s !== 'statistics').reduce((n, [, v]) => n + v.count, 0)
  return { count, lastmod: latestDate(stats.map(([, v]) => v.lastmod)), sections }
})

/** Hub sahifasi indekslanadigan tillar (hreflang). */
export async function indexableLocales(section: ListSection | 'home' | 'about'): Promise<Locale[]> {
  if (section === 'about') return [...locales]
  const counts = await Promise.all(locales.map(async (l) => [l, section === 'home' ? (await homeStat(l)).count : (await sectionStat(l, section)).count] as const))
  return counts.filter(([, n]) => hubIndexable(section, n)).map(([l]) => l)
}

/** Hub sitemap’i uchun barcha sahifalar (indekslanmaydiganlari hubSitemapUrls’da tushib qoladi). */
export async function hubSitemap() {
  const refs: HubPageRef[] = []
  for (const locale of locales) {
    const home = await homeStat(locale)
    refs.push({ locale, section: 'home', count: home.count, lastmod: home.lastmod })
    for (const s of LIST_SECTIONS) refs.push({ locale, section: s, count: home.sections[s].count, lastmod: home.sections[s].lastmod })
    refs.push({ locale, section: 'about', count: 1, lastmod: null })
  }
  return hubSitemapUrls(refs)
}


