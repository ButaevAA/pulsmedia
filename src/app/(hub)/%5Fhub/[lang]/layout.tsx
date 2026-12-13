import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { HubFrame } from '@/components/hub/HubFrame'
import { getHubDictionary } from '@/lib/dict-hub'
import { hubSite } from '@/lib/hub'
import { isLocale } from '@/lib/i18n'

/** Knowledge Hub ildiz layout’i (ichki /_hub/{til}/...; tashqaridan faqat hub hosti orqali, proxy.ts). */
export const dynamic = 'force-dynamic'

export async function generateMetadata(props: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await props.params
  if (!isLocale(lang)) return {}
  const h = getHubDictionary(lang)
  return {
    metadataBase: new URL(hubSite()),
    title: { default: h.homeTitle, template: '%s | puls.' },
    description: h.homeLead,
  }
}

export default async function HubLayout(props: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await props.params
  if (!isLocale(lang)) notFound()
  return <HubFrame locale={lang}>{props.children}</HubFrame>
}
