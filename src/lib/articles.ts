import 'server-only'

import config from '@payload-config'
import { getPayload, type Where } from 'payload'
import { cache } from 'react'

import type { Article, Author, Media, Organization, Section, Topic } from '@/payload-types'

import type { Locale } from './i18n'
import type { SectionKey } from './routes'

export const payloadClient = cache(() => getPayload({ config }))

export type Rec = { article: Article; reason?: string | null }

const rel = <T,>(v: unknown): T | null => (v && typeof v === 'object' ? (v as T) : null)
export const sectionOf = (a: Article) => rel<Section>(a.section)
export const coverOf = (a: Article) => rel<Media>(a.cover)
export const authorsOf = (a: Article) => (a.authors ?? []).map((x) => rel<Author>(x)).filter(Boolean) as Author[]
export const topicsOf = (a: Article) => (a.topics ?? []).map((x) => rel<Topic>(x)).filter(Boolean) as Topic[]
export const orgsOf = (a: Article) => (a.organizations ?? []).map((x) => rel<Organization>(x)).filter(Boolean) as Organization[]
const idsOf = (list: unknown[] | null | undefined) => (list ?? []).map((x) => (x && typeof x === 'object' ? (x as { id: number }).id : (x as number)))

/** Material shu tilda nashr qilinganmi (3 til qoidasi yoki istisno; PLAN.md 7.6). */
export function isLiveIn(a: Article, locale: Locale): boolean {
  return (a.liveLocales ?? []).includes(locale)
}

export const readingMinutesOf = (a: Article) => a.readingTimeOverride || a.readingTime || 1

const liveWhere = (extra: Where[] = []): Where => ({ and: [{ _status: { equals: 'published' } }, ...extra] })

export const getArticle = cache(async (locale: Locale, section: SectionKey, slug: string, draft = false) => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 2,
    limit: 1,
    draft,
    where: draft ? { slug: { equals: slug } } : liveWhere([{ slug: { equals: slug } }]),
  })
  const a = res.docs[0]
  if (!a || sectionOf(a)?.key !== section) return null
  if (!draft && !isLiveIn(a, locale)) return null
  return a
})

/** Shu tildagi so‘nggi nashrlar (tavsiyalar va yon panel uchun hovuz). */
export const recentPool = cache(async (locale: Locale) => {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'articles', locale, depth: 1, limit: 80, sort: ['-publishedAt', 'id'], where: liveWhere([{ liveLocales: { in: [locale] } }]) })
  return res.docs.filter((a) => isLiveIn(a, locale))
})

/**
 * “O‘qishni davom ettiring” (V26 p18Recommendations): avval muharrir tanlagani,
 * keyin umumiy mavzu/tashkilot bo‘yicha ball.
 */
export async function getRecommendations(a: Article, locale: Locale, t: { analysis: string; explainer: string; organization: string; topic: string }): Promise<Rec[]> {
  const pool = await recentPool(locale)
  const byId = new Map(pool.map((x) => [x.id, x]))
  const seen = new Set([a.id])
  const items: Rec[] = []
  for (const r of a.related ?? []) {
    const id = typeof r.article === 'object' ? r.article.id : r.article
    const x = byId.get(id)
    if (x && !seen.has(x.id)) {
      items.push({ article: x, reason: r.reason })
      seen.add(x.id)
    }
  }
  const topics = idsOf(a.topics)
  const orgs = idsOf(a.organizations)
  const sectionId = sectionOf(a)?.id
  const candidates = pool
    .filter((x) => !seen.has(x.id))
    .map((x) => {
      const shared = idsOf(x.topics).filter((t) => topics.includes(t))
      const company = idsOf(x.organizations).some((o) => orgs.includes(o))
      const score = shared.length * 4 + (shared.includes(topics[0]!) ? 3 : 0) + (company ? 10 : 0) + (sectionOf(x)?.id === sectionId ? 1 : 0) + (x.format !== 'news' ? 1 : 0)
      return { x, shared, company, score }
    })
    .filter((c) => c.shared.length || c.company)
    .sort((p, q) => q.score - p.score || Date.parse(q.x.publishedAt ?? '') - Date.parse(p.x.publishedAt ?? ''))
  for (const c of candidates) {
    if (items.length >= 3) break
    items.push({ article: c.x, reason: c.x.format === 'analysis' ? t.analysis : c.x.format === 'explainer' ? t.explainer : c.company ? t.organization : t.topic })
  }
  return items.slice(0, 3)
}

/** Muallifning boshqa materiallari (faqat yangilik bo‘lmagan janrlarda; V26 p18Author). */
export async function getAuthorOthers(a: Article, locale: Locale, exclude: Set<number>) {
  if (a.format === 'news') return []
  const author = authorsOf(a)[0]
  if (!author) return []
  const topics = idsOf(a.topics)
  const pool = await recentPool(locale)
  return pool
    .filter((x) => !exclude.has(x.id) && idsOf(x.authors).includes(author.id))
    .sort((p, q) => {
      const rank = (z: Article) => idsOf(z.topics).filter((t) => topics.includes(t)).length
      return rank(q) - rank(p) || Date.parse(q.publishedAt ?? '') - Date.parse(p.publishedAt ?? '')
    })
    .slice(0, 2)
}

/** Yon panel: so‘nggi 4 yangilik, maqola oxirida ko‘rsatilganlar chiqarib tashlanadi. */
export async function getLatestNews(locale: Locale, currentId: number, exclude: Set<number>) {
  const pool = await recentPool(locale)
  return pool
    .filter((x) => x.format === 'news' && x.id !== currentId)
    .slice(0, 4)
    .filter((x) => !exclude.has(x.id))
}

export const LISTING_PAGE_SIZE = 24

/**
 * Ro‘yxat sahifalari (bo‘lim, SI): shu tilda nashr qilingan materiallar, eng yangisi birinchi.
 * Bir xil vaqtda chiqqanlar kiritilgan tartibda (V26 dagi barqaror saralash).
 */
export async function getListing(locale: Locale, filter: Where, page = 1) {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 1,
    page,
    limit: LISTING_PAGE_SIZE,
    sort: ['-publishedAt', 'id'],
    where: liveWhere([filter, { liveLocales: { in: [locale] } }]),
  })
  return res
}
