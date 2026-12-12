import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { SiteFrame } from '@/components/site/SiteFrame'
import { getDictionary } from '@/lib/dictionaries'
import { isLocale, locales } from '@/lib/i18n'

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }))
}

// MB kurslari yarim soatda yangilanadi (ISR).
export const revalidate = 1800

export async function generateMetadata(props: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await props.params
  if (!isLocale(lang)) return {}
  const t = getDictionary(lang)
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
    title: { default: 'puls.', template: '%s — puls.' },
    description: t.tagline,
  }
}

export default async function LocaleLayout(props: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await props.params
  if (!isLocale(lang)) notFound()
  return (
    <SiteFrame locale={lang}>
      <link rel="alternate" type="application/rss+xml" title="puls." href={`/${lang}/rss.xml`} />
      {props.children}
    </SiteFrame>
  )
}
