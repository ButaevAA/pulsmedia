import type { Metadata } from 'next'

import { NotFoundPage } from '@/components/site/NotFoundPage'
import { defaultLocale, isLocale, type Locale } from '@/lib/i18n'
import { keyForSegment } from '@/lib/routes'
import * as digestView from '@/views/digest'

type Params = Promise<{ lang: string; section: string; slug: string; date: string }>

/** Uch bo‘lakli sahifalar: hozircha faqat dayjest nashri /{til}/dayjest/{tur}/{YYYY-MM-DD}/. */
async function resolve(params: Params) {
  const { lang, section, slug, date } = await params
  if (!isLocale(lang)) return null
  if (keyForSegment(lang, decodeURIComponent(section)) !== 'digest') return null
  return { locale: lang as Locale, slug: decodeURIComponent(slug), date: decodeURIComponent(date) }
}

// Maqola marshruti kabi ISR: searchParams o‘qilmaydi.
export const revalidate = 1800
export const dynamicParams = true

export function generateStaticParams() {
  return []
}

export async function generateMetadata(props: { params: Params }): Promise<Metadata> {
  const r = await resolve(props.params)
  if (!r) return {}
  return (await digestView.editionMetadata(r.locale, r.slug, r.date)) ?? {}
}

export default async function DatePage(props: { params: Params }) {
  const r = await resolve(props.params)
  const out = r ? await digestView.EditionView(r) : null
  if (!out) {
    const { lang } = await props.params
    return <NotFoundPage locale={isLocale(lang) ? lang : defaultLocale} />
  }
  return out
}
