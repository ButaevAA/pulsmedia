'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { isLocale, localeMeta, locales, type Locale } from '@/lib/i18n'
import { href, keyForSegment } from '@/lib/routes'

import { useAlternates } from './alternates'

/**
 * Umumiy til tanlovi (2026-12-07 da tasdiqlangan yagona yangi element).
 * Material sahifasi o‘z tarjimalarini PageAlternates orqali beradi;
 * tarjima yo‘q bo‘lsa o‘sha tilning bo‘lim yoki bosh sahifasi ochiladi.
 */
export function LanguageSwitcher({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname() ?? '/'
  const alternates = useAlternates()
  const ref = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    if (ref.current) ref.current.open = false
  }, [pathname])

  const targetFor = (target: Locale): string => {
    if (alternates && alternates[target]) return alternates[target]!
    const [, current, first] = pathname.split('/')
    if (!isLocale(current) || !first) return href(target)
    const key = keyForSegment(current, decodeURIComponent(first))
    return key ? href(target, key) : href(target)
  }

  return (
    <details className="p26-lang" ref={ref}>
      <summary aria-label={`${label}: ${localeMeta[locale].label}`}>{localeMeta[locale].short}</summary>
      <ul className="p26-lang-menu">
        {locales.map((l) => (
          <li key={l}>
            <Link href={targetFor(l)} hrefLang={localeMeta[l].htmlLang} lang={localeMeta[l].htmlLang} aria-current={l === locale ? 'true' : undefined}>
              {localeMeta[l].label}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  )
}
