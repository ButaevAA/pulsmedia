import 'server-only'

import { cache } from 'react'

import type { Article, GlossaryTerm, Source, Topic } from '@/payload-types'

import { isLiveIn, payloadClient } from './articles'
import { termKey, termLocales, type TermAllLocales } from './glossary'
import { locales, type Locale } from './i18n'

type L<T> = Partial<Record<Locale, T>>
type Row = { id: number; term: L<string>; slug: L<string>; shortDefinition: L<string>; updatedAt: string }

/** Barcha nashr qilingan atamalar, barcha tillar bitta so‘rovda (ro‘yxat, hreflang, sitemap). */
export const getTermRows = cache(async () => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'glossary-terms',
    locale: 'all',
    depth: 0,
    pagination: false,
    where: { _status: { equals: 'published' } },
    select: { term: true, slug: true, shortDefinition: true, updatedAt: true },
  })
  return (res.docs as unknown as Row[]).map((r) => {
    const doc = r as TermAllLocales
    return { id: r.id, langs: termLocales(doc, locales), key: termKey(doc, locales) ?? String(r.id), slug: r.slug ?? {}, term: r.term ?? {}, short: r.shortDefinition ?? {}, updatedAt: r.updatedAt }
  })
})

export type TermRow = Awaited<ReturnType<typeof getTermRows>>[number]

/** Shu tilda mavjud atamalar, alifbo tartibida. */
export async function getTermsIn(locale: Locale): Promise<TermRow[]> {
  const rows = (await getTermRows()).filter((r) => r.langs.includes(locale))
  return rows.sort((a, b) => a.term[locale]!.localeCompare(b.term[locale]!, locale))
}

/** Kamida bitta atamasi bor tillar (indeks hreflang va sitemap uchun). */
export async function glossaryLocales(): Promise<Locale[]> {
  const rows = await getTermRows()
  return locales.filter((l) => rows.some((r) => r.langs.includes(l)))
}

const rel = <T,>(v: unknown): T | null => (v && typeof v === 'object' ? (v as T) : null)

/** Atama sahifasi: shu tildagi to‘liq yozuv + bog‘liq atama/mavzu/material/manbalar (faqat shu tilda mavjudlari). */
export const getTerm = cache(async (locale: Locale, slug: string) => {
  const rows = await getTermRows()
  const row = rows.find((r) => r.slug[locale] === slug && r.langs.includes(locale))
  if (!row) return null
  const payload = await payloadClient()
  const doc = (await payload.findByID({ collection: 'glossary-terms', id: row.id, locale, fallbackLocale: false, depth: 1, populate: { articles: { slug: true } } }).catch(() => null)) as GlossaryTerm | null
  if (!doc || doc._status !== 'published') return null
  const related = (doc.relatedTerms ?? [])
    .map((x) => rel<GlossaryTerm>(x))
    .map((t) => (t ? rows.find((r) => r.id === t.id && r.langs.includes(locale)) : undefined))
    .filter((t): t is TermRow => !!t)
  const topics = (doc.topics ?? []).map((x) => rel<Topic>(x)).filter((t): t is Topic => !!t?.name && !!t.slug)
  // Materiallar alohida so‘rovda: bo‘lim kaliti (URL uchun) kerak, faqat shu tilda nashr qilinganlari.
  const articleIds = (doc.relatedArticles ?? []).map((x) => (typeof x === 'object' && x ? x.id : x))
  const found = articleIds.length
    ? await payload.find({
        collection: 'articles',
        locale,
        fallbackLocale: false,
        depth: 1,
        pagination: false,
        where: { and: [{ id: { in: articleIds } }, { _status: { equals: 'published' } }, { liveLocales: { in: [locale] } }] },
        select: { title: true, slug: true, lead: true, format: true, section: true, liveLocales: true, publishedAt: true },
        populate: { sections: { key: true } },
      })
    : { docs: [] as Article[] }
  const byId = new Map((found.docs as Article[]).filter((a) => isLiveIn(a, locale) && a.title && a.slug).map((a) => [a.id, a]))
  const articles = articleIds.map((id) => byId.get(id as number)).filter((a): a is Article => !!a)
  const sources = (doc.sources ?? []).map((x) => rel<Source>(x)).filter((s): s is Source => !!s?.url)
  return { row, doc, related, topics, articles, sources }
})
