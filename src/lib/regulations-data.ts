import 'server-only'

import { cache } from 'react'

import type { Regulation } from '@/payload-types'

import { payloadClient } from './articles'
import type { Locale } from './i18n'
import { primaryDate } from './regulations'

/** Tashkilot sahifasidagi hujjatlar chegarasi (xavfsiz yuqori chegara). */
const MAX_DOCS = 100

const published = { _status: { equals: 'published' } } as const

/** Nashr qilingan hujjat shu tilda (nomi shu tilda kiritilgan bo‘lsa; boshqa tildan to‘ldirilmaydi). */
export const getRegulation = cache(async (locale: Locale, slug: string): Promise<Regulation | null> => {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'regulations', locale, depth: 1, limit: 1, where: { and: [published, { slug: { equals: slug } }] } })
  const doc = res.docs[0]
  return doc?.title ? doc : null
})

/** Har tildagi nom (hreflang: faqat nomi kiritilgan tillar). */
export const getRegulationTitles = cache(async (id: number): Promise<Partial<Record<Locale, string>>> => {
  const payload = await payloadClient()
  const all = await payload.findByID({ collection: 'regulations', id, locale: 'all', depth: 0 })
  const t = all.title as unknown
  return t && typeof t === 'object' ? (t as Partial<Record<Locale, string>>) : {}
})

/** Shu hujjatni o‘zgartirgan (amends orqali bog‘langan) nashr qilingan hujjatlar. */
export const getAmendingRegulations = cache(async (locale: Locale, id: number): Promise<Regulation[]> => {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'regulations', locale, depth: 0, limit: MAX_DOCS, where: { and: [published, { amends: { in: [id] } }] } })
  return res.docs.filter((d) => d.title)
})

const time = (r: Regulation) => {
  const d = primaryDate(r)
  return d ? new Date(d).getTime() : 0
}

/** Tashkilot sahifasining “Hisobotlar” tabi: tashkilot chiqargan yoki unga tegishli hujjatlar (yangisi birinchi). */
export const getOrganizationRegulations = cache(async (locale: Locale, orgId: number): Promise<Regulation[]> => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'regulations',
    locale,
    depth: 0,
    limit: MAX_DOCS,
    sort: 'id',
    where: { and: [published, { or: [{ issuer: { equals: orgId } }, { affectedEntities: { in: [orgId] } }] }] },
  })
  return res.docs.filter((d) => d.title).sort((a, b) => time(b) - time(a) || a.id - b.id)
})

/** Sitemap: barcha nashr qilingan hujjatlar, barcha tillar bitta so‘rovda. */
export const getRegulationRows = cache(async () => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'regulations',
    locale: 'all',
    depth: 0,
    pagination: false,
    sort: 'id',
    where: published,
    select: { slug: true, title: true, updatedAt: true },
  })
  return res.docs.map((d) => ({ slug: d.slug, title: (d.title ?? {}) as unknown as Partial<Record<Locale, string>>, updatedAt: d.updatedAt }))
})
