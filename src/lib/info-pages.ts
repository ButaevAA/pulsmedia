import 'server-only'

import { cache } from 'react'

import type { Article, Author, InfoPage } from '@/payload-types'

import { isLiveIn, payloadClient, sectionOf } from './articles'
import { correctionRows } from './corrections'
import { locales, type Locale } from './i18n'
import { FOUNDER_SLUG } from './routes'

export type InfoKey = 'policy' | 'corrections' | 'contact'

/** Axborot sahifalari matni (bitta global, uch tab). Fallback yo‘q: tarjima qilinmagan tilda sahifa 404. */
export const getInfoPages = cache(async (locale: Locale): Promise<InfoPage> => {
  const payload = await payloadClient()
  return payload.findGlobal({ slug: 'info-pages', locale, fallbackLocale: false, depth: 0 })
})

/** JSON-LD uchun: sayt sozlamalari va asoschi (about.tsx bilan bir xil qoida). */
export const getOrgContext = cache(async (locale: Locale) => {
  const payload = await payloadClient()
  const settings = await payload.findGlobal({ slug: 'site-settings', locale, depth: 1 })
  let founder = settings.founder && typeof settings.founder === 'object' ? (settings.founder as Author) : null
  if (!founder) {
    const res = await payload.find({ collection: 'authors', locale, depth: 0, limit: 1, where: { slug: { equals: FOUNDER_SLUG } } })
    founder = res.docs[0] ?? null
  }
  return { settings, founder }
})

/** Shu tilda nashr qilingan, tuzatish izohi bor materiallar (eng yangisi birinchi). */
export const getCorrections = cache(async (locale: Locale) => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    fallbackLocale: false,
    depth: 1,
    pagination: false,
    where: { and: [{ _status: { equals: 'published' } }, { liveLocales: { in: [locale] } }, { correctionNote: { exists: true } }] },
    select: { title: true, slug: true, section: true, correctionNote: true, contentUpdatedAt: true, publishedAt: true, liveLocales: true },
    populate: { sections: { key: true } },
  })
  const live = (res.docs as Article[]).filter((a) => isLiveIn(a, locale) && a.slug && sectionOf(a)?.key)
  return correctionRows(live)
})

/** Sahifa sarlavhasi kiritilgan tillar (hreflang va sitemap uchun). */
export const infoLanguages = cache(async (key: InfoKey): Promise<Locale[]> => {
  const pages = await Promise.all(locales.map(async (l) => [l, (await getInfoPages(l))[key]?.title] as const))
  return pages.filter(([, title]) => !!title).map(([l]) => l)
})
