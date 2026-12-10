import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { Where } from 'payload'

import { ListingView } from '@/components/listing/ListingView'
import { getListing, payloadClient } from '@/lib/articles'
import { getArticleDictionary } from '@/lib/dict-article'
import { isLocale, type Locale } from '@/lib/i18n'
import { href, sectionKeyForSegment, type SectionKey } from '@/lib/routes'

type Params = Promise<{ lang: string; section: string }>
type Search = Promise<{ page?: string }>

/** SI sahifasi: “ai” bo‘limi + “Moliyaviy AI” mavzusidagi materiallar (V26 #/ai). */
const AI_TOPIC_SLUG_UZ = 'moliyaviy-ai'

async function resolve(params: Params) {
  const { lang, section } = await params
  if (!isLocale(lang)) return null
  const key = sectionKeyForSegment(lang, decodeURIComponent(section))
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
    locale: lang as Locale,
    key: key as SectionKey,
    title: key === 'ai' ? t.aiTitle : s.name,
    description: key === 'ai' ? t.aiDesc : t.listingDesc,
    filter,
  }
}

export async function generateMetadata(props: { params: Params; searchParams: Search }): Promise<Metadata> {
  const r = await resolve(props.params)
  if (!r) return {}
  const page = Number((await props.searchParams).page) || 1
  return {
    title: r.title,
    description: r.description,
    alternates: { canonical: href(r.locale, r.key) + (page > 1 ? `?page=${page}` : '') },
  }
}

export default async function SectionPage(props: { params: Params; searchParams: Search }) {
  const r = await resolve(props.params)
  if (!r) notFound()
  const page = Math.max(1, Number((await props.searchParams).page) || 1)
  const list = await getListing(r.locale, r.filter, page)
  if (page > 1 && !list.docs.length) notFound()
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
