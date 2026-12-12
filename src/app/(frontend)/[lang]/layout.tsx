import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { SiteFrame } from '@/components/site/SiteFrame'
import { getDictionary } from '@/lib/dictionaries'
import { isLocale, locales } from '@/lib/i18n'
import { getSiteSettings, SITE, SITE_NAME, TITLE_TEMPLATE } from '@/lib/seo'

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }))
}

// MB kurslari yarim soatda yangilanadi (ISR).
export const revalidate = 1800

export async function generateMetadata(props: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await props.params
  if (!isLocale(lang)) return {}
  const t = getDictionary(lang)
  const s = await getSiteSettings(lang)
  // Search Console / Bing / Yandex tasdiqlash kodlari (Sayt sozlamalari → Botlar va indekslar).
  const bing = s?.bingVerification?.trim()
  const verification = {
    ...(s?.googleVerification?.trim() ? { google: s.googleVerification.trim() } : {}),
    ...(s?.yandexVerification?.trim() ? { yandex: s.yandexVerification.trim() } : {}),
    ...(bing ? { other: { 'msvalidate.01': bing } } : {}),
  }
  // robots har sahifada pageMetadata() orqali (ochiq: index + max-image-preview:large; qidiruv, saqlanganlar, draft: noindex).
  // Layout’da berilmaydi: aks holda notFound() javobida Next’ning “noindex”i yonida ikkinchi robots tegi chiqadi.
  return {
    metadataBase: new URL(SITE),
    // V26 setMeta: document.title = (title ? title + ' | ' : '') + 'puls.'
    title: { default: SITE_NAME, template: TITLE_TEMPLATE },
    description: s?.description || t.tagline,
    ...(Object.keys(verification).length ? { verification } : {}),
  }
}

export default async function LocaleLayout(props: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await props.params
  if (!isLocale(lang)) notFound()
  return <SiteFrame locale={lang}>{props.children}</SiteFrame>
}
