import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getDictionary } from '@/lib/dictionaries'
import { defaultLocale, isLocale, type Locale } from '@/lib/i18n'
import { keyForSegment } from '@/lib/routes'
import { notFoundMetadata } from '@/lib/seo'
import { ListingPage, listingMetadata, resolveListing } from '@/views/listing'
import * as savedView from '@/views/saved'
import * as searchView from '@/views/search'
import * as aboutView from '@/views/about'
import * as dataView from '@/views/data'
import * as digestArchiveView from '@/views/digest-archive'
import * as mypulsView from '@/views/mypuls'
import * as premiumView from '@/views/premium'
import * as topicsIndexView from '@/views/topics-index'
import * as policyView from '@/views/policy'
import * as correctionsView from '@/views/corrections'
import * as contactView from '@/views/contact'
import * as glossaryView from '@/views/glossary'
import * as developersView from '@/views/developers'

type Params = Promise<{ lang: string; section: string }>
type Search = Promise<{ page?: string } & Record<string, string | string[] | undefined>>

/** Bo‘lim/ro‘yxatdan boshqa bir bo‘lakli sahifalar. */
const VIEWS = {
  topics: topicsIndexView,
  saved: savedView,
  search: searchView,
  mypuls: mypulsView,
  data: dataView,
  premium: premiumView,
  about: aboutView,
  digest: digestArchiveView,
  policy: policyView,
  corrections: correctionsView,
  contact: contactView,
  glossary: glossaryView,
  developers: developersView,
} as const

async function viewFor(params: Params) {
  const { lang, section } = await params
  if (!isLocale(lang)) return null
  const key = keyForSegment(lang, decodeURIComponent(section))
  const view = key && key in VIEWS ? VIEWS[key as keyof typeof VIEWS] : null
  return view ? { view, locale: lang as Locale } : null
}

const notFoundTitle = (lang: string) => getDictionary(isLocale(lang) ? lang : defaultLocale).notFound

export async function generateMetadata(props: { params: Params; searchParams: Search }): Promise<Metadata> {
  const v = await viewFor(props.params)
  if (v) return (await v.view.metadata(v.locale)) ?? notFoundMetadata(notFoundTitle(v.locale))
  const { lang, section } = await props.params
  const r = await resolveListing(lang, section)
  if (!r) return notFoundMetadata(notFoundTitle(lang))
  return listingMetadata(r, Number((await props.searchParams).page) || 1)
}

export default async function SectionPage(props: { params: Params; searchParams: Search }) {
  const v = await viewFor(props.params)
  if (v) {
    const out = await v.view.View({ locale: v.locale, searchParams: await props.searchParams })
    if (!out) notFound()
    return out
  }
  const { lang, section } = await props.params
  const r = await resolveListing(lang, section)
  if (!r) notFound()
  // 2+ sahifalar proxy.ts orqali ISR marshrutiga ([section]/%5Fp/[page]) boradi; bu yerda odatda 1-sahifa.
  const page = Math.max(1, Number((await props.searchParams).page) || 1)
  const out = await ListingPage({ r, page })
  if (!out) notFound()
  return out
}
