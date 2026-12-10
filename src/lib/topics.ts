import 'server-only'

import { cache } from 'react'

import type { Article, Organization, Topic } from '@/payload-types'

import { isLiveIn, orgsOf, payloadClient } from './articles'
import type { Locale } from './i18n'

const idOf = (x: unknown) => (x && typeof x === 'object' ? (x as { id: number }).id : (x as number))

/**
 * Mavzular sahifasi (V26 #/topics, T tartibida: order, keyin kiritilgan tartib): shu tilda nomi va slugi bor,
 * kamida bitta ko‘rinadigan materiali bor mavzular (bo‘sh dossye ro‘yxatga chiqmaydi).
 */
export const getTopics = cache(async (locale: Locale) => {
  const payload = await payloadClient()
  const [topics, articles] = await Promise.all([
    payload.find({ collection: 'topics', locale, depth: 0, limit: 200, sort: ['order', 'id'] }),
    payload.find({
      collection: 'articles',
      locale,
      depth: 0,
      pagination: false,
      select: { topics: true, liveLocales: true },
      where: { and: [{ _status: { equals: 'published' } }, { liveLocales: { in: [locale] } }] },
    }),
  ])
  const visible = new Map<number, Set<number>>()
  for (const a of articles.docs) {
    if (!isLiveIn(a as Article, locale)) continue
    for (const t of a.topics ?? []) {
      const id = idOf(t)
      if (!visible.has(id)) visible.set(id, new Set())
      visible.get(id)!.add(a.id)
    }
  }
  return topics.docs.filter((t) => {
    if (!t.name || !t.slug) return false
    const excluded = new Set((t.excludedArticles ?? []).map(idOf))
    return [...(visible.get(t.id) ?? [])].some((id) => !excluded.has(id))
  })
})

export const getTopicBySlug = cache(async (locale: Locale, slug: string) => {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'topics', locale, depth: 0, limit: 1, where: { slug: { equals: slug } } })
  const t = res.docs[0]
  return t && t.name ? t : null
})

/**
 * Mavzu dossyesi (V26 p18Hub): shu tilda nashr qilingan, mavzuga bog‘langan materiallar, eng yangisi birinchi;
 * muharrir chiqarib tashlaganlari (excludedArticles) ko‘rinmaydi. Tashkilotlar — shu materiallarda
 * uchraydiganlari, kiritilgan tartibda, ko‘pi bilan 6 ta.
 */
export const getTopicHub = cache(async (locale: Locale, topic: Topic) => {
  const payload = await payloadClient()
  const excluded = (topic.excludedArticles ?? []).map(idOf)
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 1,
    limit: 200,
    sort: ['-publishedAt', 'id'],
    where: {
      and: [
        { _status: { equals: 'published' } },
        { topics: { in: [topic.id] } },
        { liveLocales: { in: [locale] } },
        ...(excluded.length ? [{ id: { not_in: excluded } }] : []),
      ],
    },
  })
  const articles: Article[] = res.docs.filter((a) => isLiveIn(a, locale))
  const orgs = new Map<number, Organization>()
  for (const a of articles) for (const o of orgsOf(a)) if (o.name) orgs.set(o.id, o)
  const organizations = [...orgs.values()].sort((p, q) => p.id - q.id).slice(0, 6)
  return { articles, organizations }
})
