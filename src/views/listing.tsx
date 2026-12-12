import type { Metadata } from 'next'
import type { Where } from 'payload'

import { ListingView } from '@/components/listing/ListingView'
import { getListing, payloadClient } from '@/lib/articles'
import { formatLabels, getArticleDictionary } from '@/lib/dict-article'
import { getListingDictionary } from '@/lib/dict-listing'
import { isLocale, type Locale } from '@/lib/i18n'
import { getEditorsPicks } from '@/lib/listings'
import { href, keyForSegment, sectionKeyForSegment, type PathKey } from '@/lib/routes'
import type { Article } from '@/payload-types'

/**
 * Bo‘lim va ro‘yxat sahifalari (/uz/banklar/, /uz/yangiliklar/?page=2).
 *
 * Ikki marshrut ishlatadi: [section] (1-sahifa, dinamik) va [section]/%5Fp/[page] (2+ sahifalar,
 * ISR; proxy.ts ?page=N ni shu yerga ichki rewrite qiladi). ISR’da NotFoundPage haqiqiy 404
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
  }
}

export function listingMetadata(r: ResolvedListing, page: number): Metadata {
  const p = r.items ? 1 : page
  return {
    title: r.title,
    description: r.description,
    alternates: { canonical: href(r.locale, r.key) + (p > 1 ? `?page=${p}` : '') },
  }
}

/** Ro‘yxat sahifasi; sahifa raqami chegaradan tashqarida bo‘lsa null (404). */
export async function ListingPage({ r, page }: { r: ResolvedListing; page: number }) {
  if (r.items) {
    return <ListingView locale={r.locale} title={r.title} description={r.description} items={await r.items()} page={1} totalPages={1} basePath={href(r.locale, r.key)} />
  }
  const list = await getListing(r.locale, r.filter ?? {}, page)
  if (page > 1 && !list.docs.length) return null
  return (
    <ListingView
      locale={r.locale}
      title={r.title}
      description={r.description}
      items={list.docs}
      page={page}
      totalPages={list.totalPages}
      basePath={href(r.locale, r.key)}
    />
  )
}
