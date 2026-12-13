'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import { isLocale, localeMeta, locales, type Locale } from '@/lib/i18n'
import { href, keyForSegment } from '@/lib/routes'

import { useAlternates, type Alternates } from './alternates'

/**
 * Umumiy til tanlovi (2026-12-07 da tasdiqlangan yagona yangi element).
 * Material sahifasi o‘z tarjimalarini PageAlternates orqali beradi;
 * tarjima yo‘q bo‘lsa o‘sha tilning bo‘lim yoki bosh sahifasi ochiladi.
 */
export function LanguageSwitcher({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname() ?? '/'
  const alternates = useAlternates()
  const ref = useRef<HTMLDetailsElement>(null)
  // Sahifa <head> dagi hreflang havolalari (faqat haqiqatan nashr qilingan tarjimalar): slug sahifalarida
  // (muallif, tashkilot, mavzu, valyuta…) til almashtirgich bo‘lim ildiziga emas, o‘sha sahifaga olib borsin.
  const [headAlternates, setHeadAlternates] = useState<Alternates | null>(null)
  const readHead = useCallback(() => {
    const found: Alternates = {}
    document.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]').forEach((link) => {
      const lang = link.getAttribute('hreflang')
      if (!lang || !isLocale(lang)) return
      try {
        const url = new URL(link.href, window.location.href)
        if (url.host === window.location.host) found[lang] = url.pathname
      } catch {
        // noto‘g‘ri havola — e’tiborsiz
      }
    })
    setHeadAlternates(Object.keys(found).length ? found : null)
  }, [])

  useEffect(() => {
    if (ref.current) ref.current.open = false
    readHead()
  }, [pathname, readHead])

  const targetFor = (target: Locale): string => {
    if (alternates && alternates[target]) return alternates[target]!
    if (headAlternates && headAlternates[target]) return headAlternates[target]!
    const [, current, first] = pathname.split('/')
    if (!isLocale(current) || !first) return href(target)
    const key = keyForSegment(current, decodeURIComponent(first))
    return key ? href(target, key) : href(target)
  }

  return (
    <details className="p26-lang" ref={ref} onToggle={readHead}>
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
