import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { ContextBar } from '@/components/site/ContextBar'
import { MainNav } from '@/components/site/MainNav'
import { Masthead } from '@/components/site/Masthead'
import { SiteFooter } from '@/components/site/SiteFooter'
import { getCbuRates } from '@/lib/cbu'
import { getDictionary } from '@/lib/dictionaries'
import { isLocale, localeMeta, locales } from '@/lib/i18n'
import { defaultTopicLinks } from '@/lib/topics-default'
import '@/styles/v26/index.css'
import '@/styles/site/lang.css'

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
  const t = getDictionary(lang)
  const rates = await getCbuRates()

  return (
    <html lang={localeMeta[lang].htmlLang}>
      <body>
        <div id="pulsnotes-public-v1">
          <a href="#v5-main" className="p7-skip">
            {t.skip}
          </a>
          <Masthead locale={lang} t={t} />
          <MainNav locale={lang} t={t} />
          <ContextBar locale={lang} t={t} rates={rates} topics={defaultTopicLinks(lang, t.currencyRates)} />
          <main className="v5-main" id="v5-main">
            {props.children}
          </main>
          <SiteFooter locale={lang} t={t} />
          <div id="v5-toast" className="v5-toast" role="status" aria-live="polite" hidden />
        </div>
      </body>
    </html>
  )
}
