'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { Icon } from '@/components/Icon'
import { hubHref, isHubSection, NAV_SECTIONS, type HubSection } from '@/lib/hub'
import { isLocale, localeMeta, locales, type Locale } from '@/lib/i18n'

/**
 * Hub menyusi: V26 nav#v5-nav klasslari (MainNav bilan bir xil belgilash), hub bo‘limlari va til tanlovi
 * (V26 da tasdiqlangan .p26-lang). Til almashganda o‘sha hub bo‘limi ochiladi. Lug‘at — asosiy saytga mutlaq havola.
 */
export function HubNav({
  locale,
  labels,
  navLabel,
  languageLabel,
  searchLabel,
  glossaryUrl,
}: {
  locale: Locale
  labels: Record<HubSection, string>
  navLabel: string
  languageLabel: string
  searchLabel: string
  glossaryUrl: string
}) {
  const pathname = usePathname() ?? '/'
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.open = false
  }, [pathname])

  const [, current, first] = pathname.split('/')
  const section = isLocale(current) && isHubSection(first) ? first : undefined
  const aria = (s?: HubSection) => (s === section ? 'page' : undefined)

  return (
    <nav className="v5-nav" id="v5-nav" aria-label={navLabel}>
      <Link href={hubHref(locale)} data-nav="home" aria-current={!section && pathname === hubHref(locale) ? 'page' : undefined}>
        Hub
      </Link>
      {NAV_SECTIONS.map((s) =>
        s === 'glossary' ? (
          <a key={s} href={glossaryUrl} data-nav={s}>
            {labels[s]}
          </a>
        ) : (
          <Link key={s} href={hubHref(locale, s)} data-nav={s} aria-current={aria(s)}>
            {labels[s]}
          </Link>
        ),
      )}
      <Link href={hubHref(locale, 'search')} data-nav="search" className="v5-nav-search v5-iconbutton" aria-current={aria('search')}>
        <Icon name="search" />
        {searchLabel}
      </Link>
      <details className="p26-lang" ref={ref}>
        <summary aria-label={`${languageLabel}: ${localeMeta[locale].label}`}>{localeMeta[locale].short}</summary>
        <ul className="p26-lang-menu">
          {locales.map((l) => (
            <li key={l}>
              <Link href={hubHref(l, section)} hrefLang={localeMeta[l].htmlLang} lang={localeMeta[l].htmlLang} aria-current={l === locale ? 'true' : undefined}>
                {localeMeta[l].label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  )
}
