import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { Where } from 'payload'

import { ListingView } from '@/components/listing/ListingView'
import { getListing, payloadClient } from '@/lib/articles'
import { getArticleDictionary } from '@/lib/dict-article'
import { isLocale, type Locale } from '@/lib/i18n'
import { href, keyForSegment, sectionKeyForSegment, type SectionKey } from '@/lib/routes'
import * as savedView from '@/views/saved'
import * as searchView from '@/views/search'
import * as topicsIndexView from '@/views/topics-index'

type Params = Promise<{ lang: string; section: string }>
type Search = Promise<{ page?: string } & Record<string, string | string[] | undefined>>

/** Bo‘lim/ro‘yxatdan boshqa bir bo‘lakli sahifalar. */
const VIEWS = { topics: topicsIndexView, saved: savedView, search: searchView } as const

async function viewFor(params: Params) {
  const { lang, section } = await params
  if (!isLocale(lang)) return null
  const key = keyForSegment(lang, decodeURIComponent(section))
  const view = key && key in VIEWS ? VIEWS[key as keyof typeof VIEWS] : null
  return view ? { view, locale: lang as Locale } : null
}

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
  const v = await viewFor(props.params)
  if (v) return (await v.view.metadata(v.locale)) ?? {}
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
  const v = await viewFor(props.params)
  if (v) {
    const out = await v.view.View({ locale: v.locale, searchParams: await props.searchParams })
    if (!out) notFound()
    return out
  }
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
