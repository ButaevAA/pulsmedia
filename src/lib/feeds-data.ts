import 'server-only'

import type { Where } from 'payload'
import { cache } from 'react'

import type { Article, Author, Section, Topic } from '@/payload-types'
import { CURRENCY_CODES } from '@/views/currency'

import { authorsOf, isLiveIn, payloadClient, sectionOf, topicsOf } from './articles'
import { getDatasets } from './datasets'
import { listEditions } from './digests'
import { getDictionary } from './dictionaries'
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
  type LlmsInput,
  type NewsEntry,
  type RssChannel,
  type SitemapKind,
  type SitemapRef,
  type SitemapUrl,
} from './feeds'
import { locales, type Locale } from './i18n'
import { articleHref, digestHref, href, FOUNDER_SLUG, SECTION_KEYS, type PathKey, type SectionKey } from './routes'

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

  // Puls Data va to‘plamlar.
  const datasets = await getDatasets(locale)
  page('data', latestDate(datasets.map((d) => d.updatedAt)))
  for (const d of datasets) add(ALL((l) => href(l, 'data', d.slug)), d.updatedAt)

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

// ---------------------------------------------------------------------------
// llms.txt

const SUMMARY_EN =
  'puls. is a trilingual (Uzbek, Russian, English) news publication about banks, payments, fintech and the economy of Uzbekistan, with original data (Puls Data), explainers and analysis.'

export async function llmsInput(): Promise<LlmsInput> {
  const s = await getFeedSettings()
  const payload = await payloadClient()
  const sections = (await getSectionKeys()).filter((x) => (SECTION_KEYS as readonly string[]).includes(x.key)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const about = loc<string>((await payload.findGlobal({ slug: 'about-page', locale: 'all', depth: 0 }) as { title?: unknown }).title)
  const founder = (await payload.find({ collection: 'authors', locale: 'en', depth: 0, limit: 1, where: { slug: { equals: FOUNDER_SLUG } } })).docs[0]
  const datasets = await getDatasets('en')
  const LANG = { uz: 'O‘zbekcha (uz)', ru: 'Русский (ru)', en: 'English (en)' } as const

  const out: LlmsInput = {
    name: s.siteName,
    summary: s.description.en || SUMMARY_EN,
    details: [
      'Each language has its own URLs and canonical pages; translations are linked with hreflang. Articles are server-rendered and readable without JavaScript, login or cookies.',
    ],
    sections: [],
  }
  for (const l of locales) {
    const t = getDictionary(l)
    out.sections.push({
      heading: LANG[l],
      links: [
        { title: s.siteName, url: s.site + href(l), note: s.description[l] || t.tagline },
        ...sections.map((x) => ({ title: x.name[l] || x.key, url: s.site + href(l, x.key as SectionKey), note: null })),
        { title: 'RSS', url: s.site + rssPathFor(href(l)), note: null },
        ...(about[l] ? [{ title: about[l]!, url: s.site + href(l, 'about'), note: null }] : []),
      ],
    })
  }
  out.sections.push({
    heading: 'Puls Data',
    links: [
      { title: 'Puls Data', url: s.site + href('en', 'data'), note: 'Original datasets with source, period and unit for every figure. CSV downloads are licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); please credit “puls.” with a link.' },
      ...datasets.map((d) => ({ title: d.name, url: s.site + href('en', 'data', d.slug), note: d.unit })),
    ],
  })
  if (founder) {
    out.sections.push({
      heading: 'Author',
      links: [{ title: founder.name || 'Abdulla Butaev', url: s.site + href('en', 'authors', founder.slug), note: founder.role || null }],
    })
  }
  out.sections.push({
    heading: 'Discovery',
    links: [
      { title: 'Sitemap', url: `${s.site}/sitemap.xml`, note: null },
      { title: 'Google News sitemap', url: `${s.site}/news-sitemap.xml`, note: null },
    ],
  })
  return out
}
