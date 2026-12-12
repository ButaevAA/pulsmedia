import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'

import { HomeView } from '@/components/home/HomeView'
import { JsonLd } from '@/components/site/JsonLd'
import { LivePreviewRefresh } from '@/components/site/LivePreviewRefresh'
import { getSeoDictionary } from '@/lib/dict-seo'
import { getHome, todayISO } from '@/lib/home'
import { isLocale, type Locale } from '@/lib/i18n'
import { homeGraph } from '@/lib/jsonld'
import { href } from '@/lib/routes'
import { getFounder, getSiteSettings, hreflangs, pageMetadata } from '@/lib/seo'

type Params = Promise<{ lang: string }>

export const revalidate = 1800

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang } = await params
  if (!isLocale(lang)) return {}
  const s = await getSiteSettings(lang)
  return pageMetadata({
    locale: lang,
    path: href(lang),
    // V26: bosh sahifa sarlavhasi “puls.” (layout default). CMSdagi homeTitle berilsa — to‘liq sarlavha.
    title: s?.homeTitle ? { absolute: s.homeTitle } : null,
    description: homeDescription(lang, s?.homeDescription),
    languages: hreflangs((l) => href(l)),
  })
}

const homeDescription = (locale: Locale, fromCms?: string | null) => fromCms || getSeoDictionary(locale).homeDescription

/** Bosh sahifa: Homepage global (muharrir tanlovi) + eng yangi materiallar. */
export default async function HomePage({ params }: { params: Params }) {
  const { lang } = await params
  if (!isLocale(lang)) notFound()
  const { isEnabled: draft } = await draftMode()
  const [data, settings, founder] = await Promise.all([getHome(lang, draft), getSiteSettings(lang), getFounder(lang)])
  const ld = homeGraph({ locale: lang, settings, founder, name: settings?.homeTitle || undefined, description: homeDescription(lang, settings?.homeDescription) })
  return (
    <>
      {draft ? <LivePreviewRefresh /> : null}
      <JsonLd data={ld} />
      <HomeView locale={lang} data={data} today={todayISO()} />
    </>
  )
}
