import 'server-only'

import type { Where } from 'payload'
import { cache } from 'react'

import type { Article, Author, Section, Topic } from '@/payload-types'
import { CURRENCY_CODES } from '@/views/currency'

import { authorsOf, isLiveIn, payloadClient, sectionOf, topicsOf } from './articles'
import { getDatasets } from './datasets'
import { listEditions } from './digests'
import { getRegulationRows } from './regulations-data'
import { getDictionary } from './dictionaries'
import { getTermRows } from './glossary-data'
import { infoLanguages } from './info-pages'
import {
  articleLastmod,
  buildAlternates,
  latestDate,
  newsNow,
  resolveSiteUrl,
  RSS_LIMIT,
  selectNews,
  SITEMAP_KINDS,
  sitemapPath,
  type CrawlerToggles,
  type NewsEntry,
  type RssChannel,
  type SitemapKind,
  type SitemapRef,
  type SitemapUrl,
} from './feeds'
import { locales, type Locale } from './i18n'
import { articleHref, digestHref, href, SECTION_KEYS, type PathKey, type SectionKey } from './routes'

type L<T> = Partial<Record<Locale, T>>
const loc = <T,>(v: unknown): L<T> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as L<T>) : {})
const idOf = (v: unknown): number => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

// ---------------------------------------------------------------------------
// Sozlamalar

export type FeedSettings = {
  site: string
  siteName: string
  indexingEnabled: boolean
  crawlers: CrawlerToggles | null
  description: L<string>
  tagline: L<string>
}

export const getFeedSettings = cache(async (): Promise<FeedSettings> => {
  const payload = await payloadClient()
  const s = await payload.findGlobal({ slug: 'site-settings', locale: 'all', depth: 0 })
  return {
    site: resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL, s.primaryDomain),
    siteName: s.siteName || 'puls.',
    indexingEnabled: !!s.indexingEnabled,
    crawlers: s.crawlers ?? null,
    description: loc<string>(s.description),
    tagline: loc<string>(s.tagline),
  }
})

const channelDescription = (s: FeedSettings, locale: Locale) => s.description[locale] || s.tagline[locale] || getDictionary(locale).tagline

// ---------------------------------------------------------------------------
// Barcha nashr qilingan maqolalar (sitemap uchun, barcha tillar bitta so‘rovda)

type ArticleRow = {
  id: number
  slug: L<string>
  title: L<string>
  liveLocales: Locale[]
  sectionKey?: SectionKey
  format?: string | null
  topicIds: number[]
  publishedAt?: string | null
  firstPublishedAt?: string | null
  contentUpdatedAt?: string | null
  noindex: boolean
}

const getSectionKeys = cache(async () => {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'sections', locale: 'all', depth: 0, pagination: false })
  return res.docs as unknown as Array<Omit<Section, 'name'> & { name: L<string> }>
})

const getArticleRows = cache(async (): Promise<ArticleRow[]> => {
  const payload = await payloadClient()
  const sections = await getSectionKeys()
  const keyById = new Map(sections.map((s) => [s.id, s.key as SectionKey]))
  const res = await payload.find({
    collection: 'articles',
    locale: 'all',
    depth: 0,
    pagination: false,
    sort: ['-publishedAt', 'id'],
    where: { _status: { equals: 'published' } },
    select: { slug: true, title: true, liveLocales: true, section: true, format: true, topics: true, publishedAt: true, firstPublishedAt: true, contentUpdatedAt: true, robots: true },
  })
  return res.docs.map((a) => ({
    id: a.id,
    slug: loc<string>(a.slug),
    title: loc<string>(a.title),
    liveLocales: (a.liveLocales ?? []) as Locale[],
    sectionKey: a.section ? keyById.get(idOf(a.section)) : undefined,
    format: a.format,
    topicIds: (a.topics ?? []).map(idOf),
    publishedAt: a.publishedAt,
    firstPublishedAt: a.firstPublishedAt,
    contentUpdatedAt: a.contentUpdatedAt,
    noindex: !!a.robots?.noindex,
  }))
})

/** Maqola shu tilda indekslanadigan canonical URL’ga egami. */
const pathIn = (a: ArticleRow, l: Locale): string | null =>
  a.liveLocales.includes(l) && !a.noindex && a.sectionKey && a.slug[l] ? articleHref(l, a.sectionKey, a.slug[l]) : null

const liveIn = async (l: Locale) => (await getArticleRows()).filter((a) => pathIn(a, l))

// ---------------------------------------------------------------------------
// Sitemap

const ALL = (fn: (l: Locale) => string) => Object.fromEntries(locales.map((l) => [l, fn(l)])) as L<string>

export async function articleSitemap(locale: Locale): Promise<SitemapUrl[]> {
  const { site } = await getFeedSettings()
  return (await liveIn(locale)).map((a) => ({
    loc: site + pathIn(a, locale),
    lastmod: articleLastmod(a),
    alternates: buildAlternates(site, Object.fromEntries(locales.map((l) => [l, pathIn(a, l)]))),
  }))
}

export async function pagesSitemap(locale: Locale): Promise<SitemapUrl[]> {
  const { site } = await getFeedSettings()
  const payload = await payloadClient()
  const articles = await liveIn(locale)
  const lastOf = (list: ArticleRow[]) => latestDate(list.map(articleLastmod))
  const urls: SitemapUrl[] = []
  const add = (paths: L<string>, lastmod?: string | null) => {
    const self = paths[locale]
    if (self) urls.push({ loc: site + self, lastmod, alternates: buildAlternates(site, paths) })
  }
  const page = (key: PathKey, lastmod?: string | null) => add(ALL((l) => href(l, key)), lastmod)

  // Bosh sahifa, bo‘limlar, ro‘yxatlar.
  add(ALL((l) => href(l)), lastOf(articles))
  const sections = (await getSectionKeys()).filter((s) => (SECTION_KEYS as readonly string[]).includes(s.key)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  for (const s of sections) page(s.key as SectionKey, lastOf(articles.filter((a) => a.sectionKey === s.key)))
  page('news', lastOf(articles.filter((a) => a.format === 'news')))
  page('analysis', lastOf(articles.filter((a) => a.format === 'analysis')))
  page('explainers', lastOf(articles.filter((a) => a.format === 'explainer')))
  page('editors')

  // Mavzular va dossyelar (slug har tilda alohida; nomi bo‘lmagan tilda sahifa yo‘q).
  page('topics')
  const topics = (await payload.find({ collection: 'topics', locale: 'all', depth: 0, pagination: false, sort: ['order', 'id'] })).docs as unknown as Array<Omit<Topic, 'name' | 'slug'> & { name: L<string>; slug: L<string> }>
  for (const t of topics) {
    const paths = Object.fromEntries(locales.map((l) => [l, t.name[l] && t.slug[l] ? href(l, 'topic', t.slug[l]!) : undefined])) as L<string>
    add(paths, lastOf(articles.filter((a) => a.topicIds.includes(t.id))))
  }

  // Mualliflar (bitta profil, har tilda o‘z URL’i).
  const authors = (await payload.find({ collection: 'authors', locale, depth: 0, pagination: false, sort: 'id', select: { slug: true, name: true } })).docs as Pick<Author, 'id' | 'slug' | 'name'>[]
  for (const a of authors) if (a.name) add(ALL((l) => href(l, 'authors', a.slug)))

  // Tashkilotlar: faqat nomi shu tilda kiritilganlari indekslanadi (organization.tsx metadata bilan bir xil).
  const orgs = (await payload.find({ collection: 'organizations', locale: 'all', depth: 0, pagination: false, sort: 'id', select: { slug: true, name: true, profileUpdatedAt: true } })).docs
  for (const o of orgs) {
    const names = loc<string>(o.name)
    add(Object.fromEntries(locales.map((l) => [l, names[l] ? href(l, 'organization', o.slug) : undefined])) as L<string>, o.profileUpdatedAt)
  }

  // Moliyaviy mahsulotlar: faqat nashr qilinganlari, nomi kiritilgan tillarda (product.tsx bilan bir xil qoida).
  const products = (
    await payload.find({ collection: 'financial-products', locale: 'all', depth: 0, pagination: false, sort: 'id', where: { _status: { equals: 'published' } }, select: { slug: true, name: true, updatedAt: true } })
  ).docs
  for (const x of products) {
    const names = loc<string>(x.name)
    add(Object.fromEntries(locales.map((l) => [l, names[l] ? href(l, 'product', x.slug) : undefined])) as L<string>, x.updatedAt)
  }

  // Hujjatlar va regulyatsiya: slug barcha tillarda bitta, sahifa faqat nomi kiritilgan tillarda (views/document.tsx).
  for (const r of await getRegulationRows()) {
    add(Object.fromEntries(locales.map((l) => [l, r.title[l] ? href(l, 'document', r.slug) : undefined])) as L<string>, r.updatedAt)
  }

  // Puls Data va to‘plamlar.
  // To‘plam faqat nomi va birligi kiritilgan tillarda mavjud (getDatasets), hreflang ham faqat o‘sha tillarga.
  const dsByLocale = Object.fromEntries(await Promise.all(locales.map(async (l) => [l, await getDatasets(l)] as const))) as Record<Locale, Awaited<ReturnType<typeof getDatasets>>>
  const datasets = dsByLocale[locale]
  page('data', latestDate(datasets.map((d) => d.updatedAt)))
  for (const d of datasets) {
    add(Object.fromEntries(locales.map((l) => [l, dsByLocale[l].some((x) => x.slug === d.slug) ? href(l, 'data', d.slug) : undefined])) as L<string>, d.updatedAt)
  }

  // Valyuta sahifalari.
  for (const code of CURRENCY_CODES) add(ALL((l) => href(l, 'currency', code)))

  // Dayjestlar: arxiv + aniq nashrlar (tur sahifasi canonical’i so‘nggi nashrga ishora qiladi, shuning uchun kiritilmaydi).
  const editions = Object.fromEntries(await Promise.all(locales.map(async (l) => [l, await listEditions(l)] as const))) as Record<Locale, Awaited<ReturnType<typeof listEditions>>>
  page('digest', latestDate(editions[locale].map((e) => e.publishedAt)))
  for (const e of editions[locale]) {
    if (!e.kind || !e.date) continue
    const paths = Object.fromEntries(locales.map((l) => [l, editions[l].some((x) => x.kind === e.kind && x.date === e.date) ? digestHref(l, e.kind!, e.date) : undefined])) as L<string>
    add(paths, e.publishedAt)
  }

  // Puls haqida, Premium (sahifa matni shu tilda bo‘lsa).
  for (const [slug, key] of [['about-page', 'about'], ['premium-page', 'premium']] as const) {
    const all = await payload.findGlobal({ slug, locale: 'all', depth: 0 })
    const titles = loc<string>((all as { title?: unknown }).title)
    add(Object.fromEntries(locales.map((l) => [l, titles[l] ? href(l, key) : undefined])) as L<string>)
  }

  // Tahririy siyosat, Tuzatishlar, Aloqa (sarlavhasi shu tilda kiritilgan bo‘lsa).
  for (const key of ['policy', 'corrections', 'contact'] as const) {
    const langs = await infoLanguages(key)
    add(Object.fromEntries(locales.map((l) => [l, langs.includes(l) ? href(l, key) : undefined])) as L<string>)
  }

  // Dasturchilar (Public Data API): statik matn, barcha tillarda.
  add(ALL((l) => href(l, 'developers')))

  // Lug‘at: indeks (kamida bitta atama bo‘lgan tillarda) va atamalar (slug + matn bor tillarda).
  const terms = await getTermRows()
  const glossaryLangs = locales.filter((l) => terms.some((t) => t.langs.includes(l)))
  add(Object.fromEntries(locales.map((l) => [l, glossaryLangs.includes(l) ? href(l, 'glossary') : undefined])) as L<string>, latestDate(terms.filter((t) => t.langs.includes(locale)).map((t) => t.updatedAt)))
  for (const t of terms) {
    add(Object.fromEntries(locales.map((l) => [l, t.langs.includes(l) ? href(l, 'glossary', t.slug[l]!) : undefined])) as L<string>, t.updatedAt)
  }
  return urls
}

export async function sitemapEntries(locale: Locale, kind: SitemapKind) {
  return kind === 'articles' ? articleSitemap(locale) : pagesSitemap(locale)
}

export async function sitemapIndexRefs(): Promise<SitemapRef[]> {
  const { site } = await getFeedSettings()
  const refs: SitemapRef[] = []
  for (const l of locales) {
    const last = latestDate((await liveIn(l)).map(articleLastmod))
    for (const kind of SITEMAP_KINDS) refs.push({ loc: site + sitemapPath(l, kind), lastmod: last })
  }
  return refs
}

// ---------------------------------------------------------------------------
// Google News sitemap

export async function newsEntries(): Promise<NewsEntry[]> {
  const { site } = await getFeedSettings()
  const rows = await getArticleRows()
  const all: NewsEntry[] = []
  for (const a of rows) {
    if (!a.publishedAt) continue
    for (const l of locales) {
      const path = pathIn(a, l)
      if (path && a.title[l]) all.push({ loc: site + path, title: a.title[l]!, language: l, publishedAt: a.publishedAt })
    }
  }
  return selectNews(all, newsNow(process.env.PULS_TODAY))
}

// ---------------------------------------------------------------------------
// RSS

async function latestArticles(locale: Locale, filter?: Where): Promise<Article[]> {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 1,
    limit: RSS_LIMIT,
    sort: ['-publishedAt', 'id'],
    where: { and: [{ _status: { equals: 'published' } }, { liveLocales: { in: [locale] } }, ...(filter ? [filter] : [])] },
  })
  return res.docs.filter((a) => isLiveIn(a, locale) && !a.robots?.noindex && a.slug && sectionOf(a)?.key)
}

async function channel(locale: Locale, title: string | null, path: string, rssPath: string, articles: Article[], description?: string | null): Promise<RssChannel> {
  const s = await getFeedSettings()
  return {
    title: title ? `${s.siteName} — ${title}` : s.siteName,
    link: s.site + path,
    selfUrl: s.site + rssPath,
    description: description || channelDescription(s, locale),
    language: locale,
    items: articles.map((a) => ({
      title: a.title ?? '',
      link: s.site + articleHref(locale, sectionOf(a)?.key, a.slug),
      description: a.lead,
      pubDate: a.publishedAt,
      categories: [sectionOf(a)?.name ?? '', ...topicsOf(a).map((t) => t.name)].filter((v, i, list) => v && list.indexOf(v) === i),
      authors: authorsOf(a).map((x) => x.name).filter(Boolean),
    })),
  }
}

export const rssPathFor = (pagePath: string) => `${pagePath}rss.xml`

export async function languageFeed(locale: Locale): Promise<RssChannel> {
  return channel(locale, null, href(locale), rssPathFor(href(locale)), await latestArticles(locale))
}

/** SI sahifasi: “ai” bo‘limi + “Moliyaviy AI” mavzusi ([section]/page.tsx bilan bir xil). */
const AI_TOPIC_SLUG_UZ = 'moliyaviy-ai'

export async function sectionFeed(locale: Locale, key: SectionKey): Promise<RssChannel | null> {
  const payload = await payloadClient()
  const s = (await payload.find({ collection: 'sections', locale, where: { key: { equals: key } }, limit: 1, depth: 0 })).docs[0]
  if (!s) return null
  let filter: Where = { section: { equals: s.id } }
  if (key === 'ai') {
    const topic = (await payload.find({ collection: 'topics', locale: 'uz', where: { slug: { equals: AI_TOPIC_SLUG_UZ } }, limit: 1, depth: 0 })).docs[0]
    if (topic) filter = { or: [filter, { topics: { in: [topic.id] } }] }
  }
  const path = href(locale, key)
  return channel(locale, s.name, path, rssPathFor(path), await latestArticles(locale, filter), s.seoDescription || s.description)
}

export async function topicFeed(locale: Locale, slug: string): Promise<RssChannel | null> {
  const payload = await payloadClient()
  const t = (await payload.find({ collection: 'topics', locale, depth: 0, limit: 1, where: { slug: { equals: slug } } })).docs[0]
  if (!t || !t.name) return null
  const excluded = (t.excludedArticles ?? []).map(idOf)
  const filter: Where = { and: [{ topics: { in: [t.id] } }, ...(excluded.length ? [{ id: { not_in: excluded } }] : [])] }
  const path = href(locale, 'topic', t.slug)
  return channel(locale, t.name, path, rssPathFor(path), await latestArticles(locale, filter), t.seoDescription || t.description)
}
