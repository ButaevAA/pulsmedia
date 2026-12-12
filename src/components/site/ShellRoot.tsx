'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

import type { Locale } from '@/lib/i18n'
import { sectionKeyForSegment } from '@/lib/routes'

import { Analytics } from './Analytics'

/**
 * V26 ildiz elementi: #pulsnotes-public-v1. Sahifa turiga qarab V26 dagi klass beriladi
 * (bosh sahifa: p7-home p14-home, maqola: p7-article) va maqolada kontekst paneli bo‘lmaydi.
 */
export function ShellRoot({ locale, before, context, children }: { locale: Locale; before: ReactNode; context: ReactNode; children: ReactNode }) {
  // /{til}/{...}/ → til’dan keyingi bo‘laklar.
  const segments = (usePathname() ?? '').split('/').filter(Boolean).slice(1)
  const isHome = segments.length === 0
  const isArticle = segments.length === 2 && !!sectionKeyForSegment(locale, decodeURIComponent(segments[0] ?? ''))
  return (
    <div id="pulsnotes-public-v1" className={isHome ? 'p7-home p14-home' : isArticle ? 'p7-article' : undefined}>
      {before}
      {isArticle ? null : context}
      {children}
      <Analytics locale={locale} />
    </div>
  )
}
