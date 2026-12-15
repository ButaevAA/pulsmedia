'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { Icon } from '@/components/Icon'
import type { Dictionary } from '@/lib/dictionaries'
import type { Locale } from '@/lib/i18n'
import { FIMPLE_URL, href, type PathKey, SECTION_KEYS } from '@/lib/routes'

import { LanguageSwitcher } from './LanguageSwitcher'
import { SavedCount } from './SavedCount'

type Item = { key: PathKey | 'home'; label: string; aria?: string; nav: string }

/** V26: nav#v5-nav (JS yakuniy holati) + tasdiqlangan til tanlovi (Qidiruvdan keyin). */
export function MainNav({ locale, t }: { locale: Locale; t: Dictionary }) {
  const pathname = usePathname()
  const items: Item[] = [
    { key: 'home', label: t.nav.home, nav: 'home' },
    { key: 'banks', label: t.nav.banks, nav: 'category' },
    { key: 'fintech', label: t.nav.fintech, nav: 'category' },
    { key: 'payments', label: t.nav.payments, nav: 'category' },
    { key: 'economy', label: t.nav.economy, nav: 'category' },
    { key: 'ai', label: t.nav.ai, aria: t.nav.aiLabel, nav: 'ai' },
    { key: 'data', label: t.nav.data, nav: 'data' },
    { key: 'topics', label: t.nav.topics, nav: 'topics' },
  ]
  const link = (key: PathKey | 'home') => (key === 'home' ? href(locale) : href(locale, key))
  const current = (key: PathKey | 'home') => {
    const target = link(key)
    if (key === 'home') return pathname === target ? 'page' : undefined
    // V26: maqola sahifasida bo‘lim belgilanmaydi (maqola URL’i bo‘lim ichida bo‘lsa ham).
    if ((SECTION_KEYS as readonly string[]).includes(key)) return pathname === target ? 'page' : undefined
    return pathname?.startsWith(target) ? 'page' : undefined
  }

  return (
    <nav className="v5-nav" id="v5-nav" aria-label={t.navLabel}>
      {items.map((it) => (
        <Link key={it.key} href={link(it.key)} data-nav={it.nav} aria-label={it.aria} aria-current={current(it.key)}>
          {it.label}
        </Link>
      ))}
      <a className="p12-fimple-nav" href={FIMPLE_URL} target="_blank" rel="noopener noreferrer" aria-label={t.fimpleLabel}>
        <span className="p12-fimple-frame">
          <img src="/assets/v26/fimple-logo-nav.webp" alt="Fimple" width={2048} height={840} loading="lazy" decoding="async" />
        </span>
      </a>
      <Link className="v5-btn p22-nav-account p22-nav-premium" href={link('premium')} data-nav="premium" aria-current={current('premium')}>
        {t.nav.premium}
      </Link>
      <Link
        className="v5-btn p22-nav-account p22-nav-saved"
        href={link('saved')}
        aria-label={t.nav.saved}
        data-nav="saved"
        aria-current={current('saved')}
      >
        <Icon name="bookmark" />
        <span className="v5-header-label">
          {t.nav.saved} <SavedCount />
        </span>
      </Link>
      <Link
        className="v5-btn p22-nav-account p22-nav-mypuls"
        href={link('mypuls')}
        aria-label={t.nav.mypuls}
        data-nav="mypuls"
        aria-current={current('mypuls')}
      >
        <Icon name="user" />
        <span className="v5-header-label">{t.nav.mypuls}</span>
      </Link>
      <Link href={link('search')} data-nav="search" className="v5-nav-search v5-iconbutton" aria-current={current('search')}>
        <Icon name="search" />
        {t.nav.search}
      </Link>
      <LanguageSwitcher locale={locale} label={t.language} />
    </nav>
  )
}
