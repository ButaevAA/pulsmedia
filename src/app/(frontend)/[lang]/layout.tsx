import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { isLocale, localeMeta, locales } from '@/lib/i18n'
import '@/styles/v26/index.css'

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }))
}

export const metadata: Metadata = {
  title: 'puls.',
  description: 'Banklar, to‘lovlar va fintex.',
}

export default async function LocaleLayout(props: {
  children: React.ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await props.params
  if (!isLocale(lang)) notFound()

  return (
    <html lang={localeMeta[lang].htmlLang}>
      <body>
        <div id="pulsnotes-public-v1">{props.children}</div>
      </body>
    </html>
  )
}
