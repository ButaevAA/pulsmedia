import 'server-only'

import type { Metadata } from 'next'

import { getHubDictionary } from './dict-hub'
import { hubHref, hubIndexable, type HubSection, type ListSection } from './hub'
import { homeStat, indexableLocales, sectionStat } from './hub-data'
import type { Locale } from './i18n'
import { hreflangs, pageMetadata } from './seo'

/**
 * Hub sahifasi metadata’si: canonical — hubning o‘zida (layout metadataBase = NEXT_PUBLIC_HUB_URL),
 * hreflang — faqat shu sahifa indekslanadigan tillar orasida, kam materialli sahifa — noindex, follow.
 */
export async function hubMetadata(locale: Locale, section: HubSection | 'home'): Promise<Metadata> {
  const h = getHubDictionary(locale)
  const path = section === 'home' ? hubHref(locale) : hubHref(locale, section)
  const count =
    section === 'home' ? (await homeStat(locale)).count : section === 'about' || section === 'search' || section === 'glossary' ? 1 : (await sectionStat(locale, section as ListSection)).count
  const indexable = hubIndexable(section, count)
  const live = indexable && section !== 'search' && section !== 'glossary' ? await indexableLocales(section as ListSection | 'home' | 'about') : []
  const text = section === 'home' ? { title: h.homeTitle, lead: h.homeLead } : h.sections[section]
  return pageMetadata({
    locale,
    path,
    title: section === 'home' ? { absolute: h.homeTitle } : `${text.title} — ${h.kicker}`,
    description: text.lead,
    languages: live.length > 1 ? hreflangs((l) => (section === 'home' ? hubHref(l) : hubHref(l, section)), live) : undefined,
    noindex: !indexable,
  })
}
