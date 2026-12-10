import 'server-only'

import { cache } from 'react'

import { authorsOf, isLiveIn, orgsOf, payloadClient, sectionOf, topicsOf } from './articles'
import { getReaderDictionary } from './dict-reader'
import { formatLabels } from './dict-article'
import { locales, type Locale } from './i18n'
import { lexicalToText } from './lexical'
import { articleHref, href } from './routes'
import { norm } from './search-norm'

/**
 * Sayt qidiruvi (V26 searchIndex + search, PLAN.md T10): shu tilda nashr qilingan materiallar,
 * mavzular, tashkilotlar (va bazada bo‘lsa — mahsulot, dataset, hujjat). Normallashtirish V26 norm()
 * bilan bir xil: kirill → lotin, o‘ / o' / oʻ bir xil, diakritika va tinish belgilari olib tashlanadi.
 */

export const RESULT_TYPES = ['article', 'topic', 'entity', 'product', 'dataset', 'document'] as const
export type ResultType = (typeof RESULT_TYPES)[number]

export type SearchItem = {
  type: ResultType
  title: string
  desc: string
  url: string
  /** YYYY-MM-DD (Asia/Samarkand). */
  at: string
  /** Bog‘liq tashkilot sluglari. */
  entities: string[]
  category?: string
  genre?: string
  langs: string[]
  /** Normallashtirilgan qidiruv matni. */
  text: string
}

export type SearchQuery = { q: string; type: string; entity: string; from: string; to: string; category: string; genre: string; lang: string }

const dayOf = (value: string | null | undefined) => {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Samarkand', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value))
}

/** Shu tilda nashr qilingan barcha materiallar (qidiruv hovuzi). */
const liveArticles = cache(async (locale: Locale) => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 1,
    pagination: false,
    sort: ['-publishedAt', 'id'],
    where: { and: [{ _status: { equals: 'published' } }, { liveLocales: { in: [locale] } }] },
  })
  return res.docs.filter((a) => isLiveIn(a, locale))
})

/** Hali sxemada bo‘lmasligi mumkin bo‘lgan maydonlar (tashkilot sahifasi va Puls Data bosqichi qo‘shadi). */
type Loose = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const list = (v: unknown) => (Array.isArray(v) ? (v as Loose[]) : [])

export const buildIndex = cache(async (locale: Locale): Promise<SearchItem[]> => {
  const payload = await payloadClient()
  const t = getReaderDictionary(locale)
  const [articles, topics, orgs] = await Promise.all([
    liveArticles(locale),
    payload.find({ collection: 'topics', locale, depth: 0, limit: 500, sort: ['order', 'id'] }),
    payload.find({ collection: 'organizations', locale, depth: 0, limit: 500, sort: ['id'] }),
  ])
  const topicOrgs = new Map<number, Set<string>>()
  const items: SearchItem[] = []
  for (const a of articles) {
    const section = sectionOf(a)
    const ts = topicsOf(a)
    const os = orgsOf(a)
    for (const tp of ts) {
      if (!topicOrgs.has(tp.id)) topicOrgs.set(tp.id, new Set())
      os.forEach((o) => topicOrgs.get(tp.id)!.add(o.slug))
    }
    items.push({
      type: 'article',
      title: a.title ?? '',
      desc: a.lead ?? '',
      url: articleHref(locale, section?.key, a.slug),
      at: dayOf(a.publishedAt),
      entities: os.map((o) => o.slug),
      category: section?.key,
      genre: a.format ?? undefined,
      langs: (a.liveLocales ?? []).filter((l): l is Locale => (locales as readonly string[]).includes(l)),
      text: norm(
        [
          a.title,
          a.lead,
          ...(a.keyPoints ?? []).map((k) => k.text),
          lexicalToText(a.body),
          section?.name,
          ...os.flatMap((o) => [o.name, ...(o.aliases ?? []).map((x) => x.value)]),
          ...ts.map((x) => x.name),
          ...authorsOf(a).map((x) => x.name),
        ].join(' '),
      ),
    })
  }
  const visibleTopics = new Set(articles.flatMap((a) => topicsOf(a).map((x) => x.id)))
  for (const tp of topics.docs) {
    if (!tp.name || !tp.slug || !visibleTopics.has(tp.id)) continue
    const desc = tp.dossierSummary || tp.description || ''
    const ents = [...(topicOrgs.get(tp.id) ?? [])]
    const orgNames = orgs.docs.filter((o) => ents.includes(o.slug)).map((o) => o.name)
    items.push({ type: 'topic', title: tp.name, desc, url: href(locale, 'topic', tp.slug), at: dayOf(tp.updatedAt), entities: ents, langs: [locale], text: norm([tp.name, desc, ...orgNames].join(' ')) })
  }
  for (const o of orgs.docs) {
    if (!o.name || !o.slug) continue
    const desc = str((o as unknown as Loose).description) || o.seoDescription || lexicalToText(o.profile).split('\n')[0] || t.orgTypes[o.type]
    items.push({
      type: 'entity',
      title: o.name,
      desc,
      url: href(locale, 'organization', o.slug),
      at: dayOf(str((o as unknown as Loose).profileUpdatedAt) || o.updatedAt),
      entities: [o.slug],
      langs: [locale],
      text: norm([o.name, ...(o.aliases ?? []).map((x) => x.value), desc].join(' ')),
    })
  }
  // Mahsulot va hujjatlar tashkilot yozuvi ichida (products[], documents[]), bo‘lsa.
  for (const o of orgs.docs as unknown as (Loose & { slug: string; name: string; updatedAt: string })[]) {
    if (!o.name || !o.slug) continue
    const orgUrl = href(locale, 'organization', o.slug)
    for (const p of list(o.products)) {
      const title = str(p.name)
      if (!title) continue
      const desc = str(p.description)
      items.push({ type: 'product', title, desc, url: orgUrl, at: dayOf(str(o.profileUpdatedAt) || o.updatedAt), entities: [o.slug], langs: [locale], text: norm([title, str(p.category), desc, o.name].join(' ')) })
    }
    for (const d of list(o.documents)) {
      const title = str(d.title)
      if (!title) continue
      const url = str(d.url)
      items.push({
        type: 'document',
        title,
        desc: str(d.status),
        url: /^https?:\/\//.test(url) || url.startsWith('/') ? url : orgUrl,
        at: dayOf(str(d.date) || o.updatedAt),
        entities: [o.slug],
        langs: [locale],
        text: norm([title, str(d.status), o.name].join(' ')),
      })
    }
  }
  // Puls Data datasetlari (to‘plam bo‘lsa).
  if ('datasets' in payload.collections) {
    try {
      const res = await payload.find({ collection: 'datasets' as 'topics', locale, depth: 1, limit: 500, sort: ['order', 'id'] as never })
      for (const x of res.docs as unknown as Loose[]) {
        const title = str(x.name)
        const slug = str(x.slug)
        if (!title || !slug) continue
        const desc = str(x.description)
        const orgsOfSeries = list(x.series).map((sr) => sr.organization as Loose | null).filter((v): v is Loose => !!v && typeof v === 'object')
        items.push({
          type: 'dataset',
          title,
          desc,
          url: href(locale, 'data', slug),
          at: dayOf(str(x.dataUpdatedAt) || str(x.updatedAt)),
          entities: orgsOfSeries.map((v) => str(v.slug)).filter(Boolean),
          langs: [locale],
          text: norm([title, desc, str(x.unit), ...orgsOfSeries.map((v) => str(v.name))].join(' ')),
        })
      }
    } catch {
      // Dataset tuzilishi farq qilsa, qidiruv qolgan natijalar bilan ishlayveradi.
    }
  }
  return items
})

/** Filtr tanlovlari (V26 options): tashkilotlar, bo‘limlar, mavjud janrlar. */
export const getFilterOptions = cache(async (locale: Locale) => {
  const payload = await payloadClient()
  const [orgs, sections, articles] = await Promise.all([
    payload.find({ collection: 'organizations', locale, depth: 0, limit: 500, sort: ['id'] }),
    payload.find({ collection: 'sections', locale, depth: 0, limit: 50, sort: ['order', 'id'] }),
    liveArticles(locale),
  ])
  const present = new Set(articles.map((a) => a.format).filter(Boolean) as string[])
  return {
    entities: orgs.docs.filter((o) => o.name && o.slug).map((o) => [o.slug, o.name] as [string, string]),
    categories: sections.docs.filter((s) => s.name).map((s) => [s.key, s.name] as [string, string]),
    genres: Object.keys(formatLabels)
      .filter((f) => present.has(f))
      .map((f) => [f, formatLabels[f]![locale]] as [string, string]),
  }
})

export function readQuery(sp: Record<string, string | string[] | undefined>): SearchQuery {
  const one = (k: string) => {
    const v = sp[k]
    return (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 200) ?? ''
  }
  const date = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(one(k)) ? one(k) : '')
  return { q: one('q'), type: one('type'), entity: one('entity'), from: date('from'), to: date('to'), category: one('category'), genre: one('genre'), lang: one('lang') }
}

export async function runSearch(locale: Locale, query: SearchQuery) {
  const invalid = !!(query.from && query.to && query.from > query.to)
  if (invalid) return { invalid, results: [] as SearchItem[] }
  const tokens = norm(query.q).split(' ').filter(Boolean)
  const index = await buildIndex(locale)
  const results = index.filter(
    (x) =>
      (!query.type || x.type === query.type) &&
      (!query.entity || x.entities.includes(query.entity)) &&
      (!query.from || x.at >= query.from) &&
      (!query.to || x.at <= query.to) &&
      (!query.category || x.category === query.category) &&
      (!query.genre || x.genre === query.genre) &&
      (!query.lang || x.langs.includes(query.lang)) &&
      tokens.every((tk) => x.text.includes(tk)),
  )
  return { invalid, results }
}

