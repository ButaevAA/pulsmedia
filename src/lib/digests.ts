import 'server-only'

import type { Where } from 'payload'
import { cache } from 'react'

import type { Digest } from '@/payload-types'

import { payloadClient } from './articles'
import type { Locale } from './i18n'
import type { DigestKind } from './routes'

/** Shu tilda nashr qilingan dayjestlar (3 til qoidasi yoki istisno, Articles bilan bir xil). */
const liveWhere = (locale: Locale, extra: Where[] = []): Where => ({
  and: [{ _status: { equals: 'published' } }, { liveLocales: { in: [locale] } }, ...extra],
})

const isLive = (d: Digest, locale: Locale) => (d.liveLocales ?? []).includes(locale)

/** Aniq nashr: /{til}/dayjest/{tur}/{sana}/. */
export const getEdition = cache(async (locale: Locale, kind: DigestKind, date: string, draft = false): Promise<Digest | null> => {
  const payload = await payloadClient()
  const where: Where[] = [{ kind: { equals: kind } }, { date: { equals: date } }]
  const res = await payload.find({ collection: 'digests', locale, depth: 2, limit: 1, draft, where: draft ? { and: where } : liveWhere(locale, where) })
  const d = res.docs[0]
  if (!d || (!draft && !isLive(d, locale))) return null
  return d
})

/** Shu turdagi eng so‘nggi nashr: /{til}/dayjest/{tur}/. */
export const getLatestEdition = cache(async (locale: Locale, kind: DigestKind): Promise<Digest | null> => {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'digests', locale, depth: 2, limit: 1, sort: ['-date', '-publishedAt'], where: liveWhere(locale, [{ kind: { equals: kind } }]) })
  return res.docs.find((d) => isLive(d, locale)) ?? null
})

/** Arxiv: eng yangisi birinchi (V26: publishedAt bo‘yicha kamayish). */
export const listEditions = cache(async (locale: Locale, kind?: DigestKind, date?: string): Promise<Digest[]> => {
  const payload = await payloadClient()
  const extra: Where[] = []
  if (kind) extra.push({ kind: { equals: kind } })
  if (date) extra.push({ date: { equals: date } })
  const res = await payload.find({ collection: 'digests', locale, depth: 0, limit: 500, sort: ['-publishedAt', '-id'], where: liveWhere(locale, extra) })
  return res.docs.filter((d) => isLive(d, locale))
})

/** Arxivdagi eng eski va eng yangi nashr sanasi (bo‘sh sahifa matni uchun). */
export const editionRange = cache(async (locale: Locale): Promise<{ from: string; to: string } | null> => {
  const all = await listEditions(locale)
  if (!all.length) return null
  const dates = all.map((d) => d.date).sort()
  return { from: dates[0]!, to: dates[dates.length - 1]! }
})
