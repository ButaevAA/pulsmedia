'use server'

import type { Where } from 'payload'
import type { ReactNode } from 'react'

import { StoryCard } from '@/components/cards/StoryCard'
import { NewsRow, SavedRow } from '@/components/reader/ReaderRows'
import { getArticleDictionary } from '@/lib/dict-article'
import { isLocale, type Locale } from '@/lib/i18n'
import { articleHref } from '@/lib/routes'
import type { Article } from '@/payload-types'

import { authorsOf, isLiveIn, orgsOf, payloadClient, sectionOf, topicsOf } from './articles'

/**
 * Brauzerda saqlangan ro‘yxatlar (localStorage) bo‘yicha kartalarni serverda chizadi.
 * Faqat nashr qilingan va shu tilda jonli materiallar qaytadi; o‘chirilgan/qoralama ID’lar jim tashlab ketiladi.
 */

const MAX = 200
const toIds = (list: unknown) =>
  (Array.isArray(list) ? list : [])
    .map((x) => Number(x))
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, MAX)

async function liveByWhere(locale: Locale, extra: Where) {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 1,
    limit: MAX,
    sort: ['-publishedAt', 'id'],
    where: { and: [{ _status: { equals: 'published' } }, { liveLocales: { in: [locale] } }, extra] },
  })
  return res.docs.filter((a) => isLiveIn(a, locale))
}

/** Saqlanganlar sahifasi: saqlash tartibida (oxirgi saqlangan birinchi). */
export async function loadSavedRows(locale: string, ids: string[]): Promise<{ id: string; node: ReactNode }[]> {
  if (!isLocale(locale)) return []
  const wanted = toIds(ids)
  if (!wanted.length) return []
  const docs = await liveByWhere(locale, { id: { in: wanted } })
  const byId = new Map(docs.map((a) => [a.id, a]))
  const t = getArticleDictionary(locale)
  return wanted
    .map((id) => byId.get(id))
    .filter((a): a is Article => !!a)
    .map((a) => ({ id: String(a.id), node: <SavedRow key={a.id} article={a} locale={locale} t={t} /> }))
}

export type FollowedItem = {
  id: string
  /** Mazmunli yangilanish yoki nashr vaqti (o‘qilganlik shu bilan solishtiriladi). */
  rev: string
  title: string
  path: string
  card: ReactNode
  row: ReactNode
}

/** Mening Puls’im: kuzatilayotgan mavzu/tashkilot/muallif materiallari, eng yangi tahrir birinchi. */
export async function loadFollowed(locale: string, follows: string[]): Promise<FollowedItem[]> {
  if (!isLocale(locale) || !Array.isArray(follows)) return []
  const pick = (type: string) => toIds(follows.filter((k) => typeof k === 'string' && k.startsWith(type + ':')).map((k) => k.slice(type.length + 1)))
  const topics = pick('topic')
  const orgs = pick('organization')
  const authors = pick('author')
  if (!topics.length && !orgs.length && !authors.length) return []
  const or: Where[] = [
    ...(topics.length ? [{ topics: { in: topics } }] : []),
    ...(orgs.length ? [{ organizations: { in: orgs } }] : []),
    ...(authors.length ? [{ authors: { in: authors } }] : []),
  ]
  const docs = (await liveByWhere(locale, { or })).filter(
    (a) => topicsOf(a).some((x) => topics.includes(x.id)) || orgsOf(a).some((x) => orgs.includes(x.id)) || authorsOf(a).some((x) => authors.includes(x.id)),
  )
  const revOf = (a: Article) => a.contentUpdatedAt || a.publishedAt || a.updatedAt
  const t = getArticleDictionary(locale)
  return docs
    .sort((p, q) => Date.parse(revOf(q)) - Date.parse(revOf(p)) || p.id - q.id)
    .map((a) => ({
      id: String(a.id),
      rev: new Date(revOf(a)).toISOString(),
      title: a.title ?? '',
      path: articleHref(locale, sectionOf(a)?.key, a.slug),
      card: <StoryCard key={a.id} article={a} locale={locale} t={t} />,
      row: <NewsRow key={a.id} article={a} locale={locale} t={t} />,
    }))
}
