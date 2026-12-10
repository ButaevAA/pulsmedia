import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'

import { HomeView } from '@/components/home/HomeView'
import { LivePreviewRefresh } from '@/components/site/LivePreviewRefresh'
import { getHome, todayISO } from '@/lib/home'
import { isLocale } from '@/lib/i18n'
import { href } from '@/lib/routes'

type Params = Promise<{ lang: string }>

export const revalidate = 1800

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang } = await params
  if (!isLocale(lang)) return {}
  return { alternates: { canonical: href(lang) } }
}

/** Bosh sahifa: Homepage global (muharrir tanlovi) + eng yangi materiallar. */
export default async function HomePage({ params }: { params: Params }) {
  const { lang } = await params
  if (!isLocale(lang)) notFound()
  const { isEnabled: draft } = await draftMode()
  const data = await getHome(lang, draft)
  return (
    <>
      {draft ? <LivePreviewRefresh /> : null}
      <HomeView locale={lang} data={data} today={todayISO()} />
    </>
  )
}
