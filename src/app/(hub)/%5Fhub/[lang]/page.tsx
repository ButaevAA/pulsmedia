import type { Metadata } from 'next'

import { HubHome } from '@/components/hub/HubSections'
import { getHubDictionary } from '@/lib/dict-hub'
import { homeStat } from '@/lib/hub-data'
import { hubMetadata } from '@/lib/hub-seo'
import { isLocale } from '@/lib/i18n'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  return isLocale(lang) ? hubMetadata(lang, 'home') : {}
}

/** Hub bosh sahifasi: bo‘lim kartalari — yozuvlar soni va so‘nggi yangilanish. */
export default async function HubHomePage({ params }: Props) {
  const { lang } = await params
  if (!isLocale(lang)) return null
  const stat = await homeStat(lang)
  return <HubHome locale={lang} h={getHubDictionary(lang)} stats={stat.sections} total={stat.count} lastmod={stat.lastmod} />
}
