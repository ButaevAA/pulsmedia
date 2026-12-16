import type { Metadata } from 'next'
import type { Where } from 'payload'

import { ListingView } from '@/components/listing/ListingView'
import { JsonLd } from '@/components/site/JsonLd'
import { getListing, payloadClient, sectionOf } from '@/lib/articles'
import { formatLabels, getArticleDictionary } from '@/lib/dict-article'
import { getListingDictionary } from '@/lib/dict-listing'
import { isLocale, type Locale } from '@/lib/i18n'
import { getEditorsPicks } from '@/lib/listings'
import { collectionGraph } from '@/lib/jsonld'
import { articleHref, href, keyForSegment, sectionKeyForSegment, type PathKey } from '@/lib/routes'
import { getSiteSettings, hreflangs, pageMetadata, templateTitle } from '@/lib/seo'
import type { Article } from '@/payload-types'

/**
 * Bo‘lim va ro‘yxat sahifalari (/uz/banklar/, /uz/yangiliklar/?page=2).
 *
 * Asosiy marshrut: [section]/%5Fp/[page] (ISR; proxy.ts /{til}/{bo‘lim}/ ni /_p/1/ ga, ?page=N ni
 * /_p/N/ ga ichki rewrite qiladi). [section] (dinamik) faqat proxy’siz holat uchun zaxira. ISR’da NotFoundPage haqiqiy 404
 * statusini va sayt qobig‘ini beradi; dinamik sahifadagi notFound() esa Next.js 16.3+ da bo‘sh
 * `__next_error__` qobig‘ini qaytaradi (qarang: components/site/NotFoundPage.tsx).
 */

/** SI sahifasi: “ai” bo‘limi + “Moliyaviy AI” mavzusidagi materiallar (V26 #/ai). */
const AI_TOPIC_SLUG_UZ = 'moliyaviy-ai'

/** Bo‘limdan tashqari ro‘yxatlar: lenta, janrlar, muharrir tanlovi. */
const LISTING_KEYS = ['news', 'analysis', 'explainers', 'editors'] as const
type ListingKey = (typeof LISTING_KEYS)[number]

/** Sahifalanadigan ro‘yxatlar (proxy.ts ?page=N ni faqat shularda ISR marshrutiga yo‘naltiradi). */
export const PAGINATED_KEYS: readonly PathKey[] = ['news', 'analysis', 'explainers', 'banks', 'fintech', 'payments', 'economy', 'ai']

export type ResolvedListing = {
  locale: Locale
  key: PathKey
  title: string
  description: string
  /** Sahifalanadigan ro‘yxat filtri yoki tayyor (sahifalanmaydigan) ro‘yxat. */
  filter?: Where
  items?: () => Promise<Article[]>
  /** Bo‘lim sahifasi: CMSdagi SEO maydonlari va sarlavha shabloni qo‘llanadi. */
  section?: { seoTitle?: string | null; seoDescription?: string | null }
}

function resolveListingKey(locale: Locale, key: ListingKey): ResolvedListing {
  const t = getArticleDictionary(locale)
  const l = getListingDictionary(locale)
  switch (key) {
    case 'news':
      // V26 lentasi faqat manbasi bor haqiqiy xabarlar (nashr qoidasi ham manbani talab qiladi).
      return { locale, key, title: l.newsTitle, description: l.newsDesc, filter: { and: [{ format: { equals: 'news' } }, { 'sources.url': { exists: true } }] } }
    case 'analysis':
      return { locale, key, title: formatLabels.analysis![locale], description: t.listingDesc, filter: { format: { equals: 'analysis' } } }
    case 'explainers':
      return { locale, key, title: formatLabels.explainer![locale], description: t.listingDesc, filter: { format: { equals: 'explainer' } } }
    case 'editors':
      return { locale, key, title: l.editorsTitle, description: l.editorsDesc, items: () => getEditorsPicks(locale) }
  }
}

export async function resolveListing(lang: string, section: string): Promise<ResolvedListing | null> {
  if (!isLocale(lang)) return null
  const segment = decodeURIComponent(section)
  const listingKey = keyForSegment(lang, segment)
  if (listingKey && (LISTING_KEYS as readonly string[]).includes(listingKey)) return resolveListingKey(lang, listingKey as ListingKey)
  const key = sectionKeyForSegment(lang, segment)
  if (!key) return null
  const payload = await payloadClient()
  const s = (await payload.find({ collection: 'sections', locale: lang, where: { key: { equals: key } }, limit: 1, depth: 0 })).docs[0]
  if (!s) return null
  const t = getArticleDictionary(lang)
  let filter: Where = { section: { equals: s.id } }
  if (key === 'ai') {
    const topic = (await payload.find({ collection: 'topics', locale: 'uz', where: { slug: { equals: AI_TOPIC_SLUG_UZ } }, limit: 1, depth: 0 })).docs[0]
    if (topic) filter = { or: [filter, { topics: { in: [topic.id] } }] }
  }
  return {
    locale: lang,
    key,
    title: key === 'ai' ? t.aiTitle : s.name,
    description: key === 'ai' ? t.aiDesc : t.listingDesc,
    filter,
    section: { seoTitle: s.seoTitle, seoDescription: s.seoDescription },
  }
}

export async function listingMetadata(r: ResolvedListing, page: number): Promise<Metadata> {
  const p = r.items ? 1 : Math.max(1, page)
  const suffix = p > 1 ? `?page=${p}` : ''
  const settings = r.section ? await getSiteSettings(r.locale) : null
  return pageMetadata({
    locale: r.locale,
    path: href(r.locale, r.key) + suffix,
    // V26: sahifa sarlavhasi (h1) + “ | puls.”; bo‘limlarda CMS seoTitle yoki bo‘lim shabloni.
    title: r.section ? r.section.seoTitle || templateTitle(settings?.sectionTitleTemplate, r.title) : r.title,
    description: r.section?.seoDescription || r.description,
    languages: hreflangs((l) => href(l, r.key) + suffix),
  })
}

function listingLd(r: ResolvedListing, items: Article[], page: number) {
  const path = href(r.locale, r.key) + (page > 1 ? `?page=${page}` : '')
  return collectionGraph({
    locale: r.locale,
    path,
    name: r.title,
    description: r.description,
    crumbs: [
      { name: getArticleDictionary(r.locale).home, path: href(r.locale) },
      { name: r.title, path: href(r.locale, r.key) },
    ],
    items: items.map((a) => ({ url: articleHref(r.locale, sectionOf(a)?.key, a.slug), name: a.title })),
  })
}

/** Ro‘yxat sahifasi; sahifa raqami chegaradan tashqarida bo‘lsa null (404). */
export async function ListingPage({ r, page }: { r: ResolvedListing; page: number }) {
  if (r.items) {
    const items = await r.items()
    return (
      <>
        <JsonLd data={listingLd(r, items, 1)} />
        <ListingView locale={r.locale} title={r.title} description={r.description} items={items} page={1} totalPages={1} basePath={href(r.locale, r.key)} />
      </>
    )
  }
  const list = await getListing(r.locale, r.filter ?? {}, page)
  if (page > 1 && !list.docs.length) return null
  return (
    <>
      <JsonLd data={listingLd(r, list.docs, page)} />
      <ListingView
      locale={r.locale}
      title={r.title}
      description={r.description}
      items={list.docs}
      page={page}
      totalPages={list.totalPages}
      basePath={href(r.locale, r.key)}
      />
    </>
  )
}
