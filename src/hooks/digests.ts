import { APIError, type CollectionAfterChangeHook, type CollectionBeforeChangeHook, type CollectionBeforeValidateHook, type PayloadRequest } from 'payload'

import { checkDigestReadiness, type DigestItemVariant } from '../lib/digest-readiness'
import { isLocale, locales, type Locale } from '../lib/i18n'
import { digestHref, type DigestKind } from '../lib/routes'

type Loc<T> = Partial<Record<Locale, T>> | T | undefined | null
type Item = { id?: string; article?: unknown; title?: Loc<string>; summary?: Loc<string>; context?: Loc<string> }

const currentLocale = (req: PayloadRequest): Locale => (isLocale(req.locale as string) ? (req.locale as Locale) : 'uz')
const pick = <T>(v: Loc<T>, l: Locale): T | undefined =>
  v && typeof v === 'object' && !Array.isArray(v) && l in (v as object) ? (v as Record<Locale, T>)[l] : undefined
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id?: unknown }).id : v) as number | undefined

/** Nashr kaliti (V26 D.editions id): 2026-11-28-morning. */
export const digestBeforeValidate: CollectionBeforeValidateHook = ({ data, originalDoc }) => {
  if (!data) return data
  const date = data.date ?? originalDoc?.date
  const kind = data.kind ?? originalDoc?.kind
  if (date && kind) data.edition = `${date}-${kind}`
  return data
}

export const digestBeforeChange: CollectionBeforeChangeHook = async ({ data, req, originalDoc }) => {
  const locale = currentLocale(req)
  const user = req.user as { id: number; role?: string } | null

  // Barcha tillardagi joriy holat + shu so‘rovdagi o‘zgarishlar (lokalizatsiyalangan band matnlari ham).
  // Lokal API req.locale’ni o‘zgartiradi (locale: 'all'): so‘rovdan keyin tiklanadi, aks holda bandlarning lokal matnlari yozilmaydi.
  const saved = { locale: req.locale, fallbackLocale: req.fallbackLocale }
  const full = originalDoc?.id
    ? ((await req.payload.findByID({ collection: 'digests', id: originalDoc.id, locale: 'all', draft: true, depth: 0, req }).catch(() => null)) as Record<string, unknown> | null)
    : null
  Object.assign(req, saved)
  const fullItems = (Array.isArray(full?.items) ? full.items : []) as Item[]
  const items = (Array.isArray(data.items) ? data.items : fullItems) as Item[]
  const mergedItems = items.map((it) => {
    const prev = fullItems.find((p) => p.id && p.id === it.id)
    const merge = (key: 'title' | 'summary' | 'context') => {
      const base = (prev?.[key] && typeof prev[key] === 'object' ? prev[key] : {}) as Record<string, string>
      return key in it ? { ...base, [locale]: it[key] as string } : base
    }
    return { article: it.article, title: merge('title'), summary: merge('summary') }
  })
  const statusBase = (full?.translationStatus && typeof full.translationStatus === 'object' ? full.translationStatus : {}) as Record<string, string>
  const translationStatus: Record<string, string | undefined> = 'translationStatus' in data ? { ...statusBase, [locale]: data.translationStatus } : statusBase

  // Band materiali qaysi tillarda nashr qilingan (ogohlantirish uchun).
  const articleIds = [...new Set(mergedItems.map((i) => idOf(i.article)).filter(Boolean))] as number[]
  const live = new Map<number, Locale[]>()
  if (articleIds.length) {
    const res = await req.payload.find({ collection: 'articles', where: { id: { in: articleIds } }, depth: 0, limit: articleIds.length, req })
    for (const a of res.docs) live.set(a.id, (a.liveLocales ?? []) as Locale[])
    Object.assign(req, saved)
  }

  const variants: Parameters<typeof checkDigestReadiness>[0]['variants'] = {}
  for (const l of locales) {
    variants[l] = {
      translationStatus: translationStatus[l],
      items: mergedItems.map((i): DigestItemVariant => ({ title: pick(i.title as Loc<string>, l), summary: pick(i.summary as Loc<string>, l) })),
    }
  }
  const readiness = checkDigestReadiness({
    kind: data.kind ?? (full?.kind as string),
    date: data.date ?? (full?.date as string),
    publishedAt: data.publishedAt ?? (full?.publishedAt as string),
    itemsCount: mergedItems.length,
    articleLive: mergedItems.map((i) => Object.fromEntries((live.get(idOf(i.article) ?? -1) ?? []).map((l) => [l, true]))),
    exception: (data.publishException ?? full?.publishException) as { enabled?: boolean; reason?: string },
    variants,
  })
  const fixture = !!req.context?.fixture
  data.readiness = { ...readiness, ...(fixture ? { publishLocales: readiness.readyLocales } : {}), checkedAt: new Date().toISOString() }
  data.liveLocales = fixture ? readiness.readyLocales : readiness.publishLocales

  if (data._status === 'published') {
    if (user?.role === 'author') throw new APIError('Muallif dayjestni nashr qila olmaydi: muharrir tasdig‘i kerak.', 403)
    // Faqat lokal API (seed skriptlari) context.fixture qo‘ya oladi; REST/GraphQL orqali mumkin emas.
    if (readiness.blocking.length && !fixture) {
      const list = readiness.blocking.map((i) => (i.locale ? `[${i.locale.toUpperCase()}] ` : '') + i.message).join(' ')
      throw new APIError(`Nashrga tayyor emas: ${list}`, 400)
    }
    if (!data.publishedAt && !full?.publishedAt) data.publishedAt = new Date().toISOString()
  }
  return data
}

/** Nashr qilinganda: nashr sahifasi, tur sahifasi (so‘nggi nashr) va arxiv yangilanadi. */
export const digestAfterChange: CollectionAfterChangeHook = async ({ doc, previousDoc }) => {
  if (doc._status !== 'published' && previousDoc?._status !== 'published') return doc
  try {
    const { revalidatePath } = await import('next/cache')
    for (const l of locales) {
      for (const d of [doc, previousDoc]) {
        if (!d?.kind || !d?.date) continue
        revalidatePath(digestHref(l, d.kind as DigestKind, d.date))
        revalidatePath(digestHref(l, d.kind as DigestKind))
      }
      revalidatePath(digestHref(l))
    }
  } catch {
    // Next.js tashqarisida (CLI, seed) cache yo‘q.
  }
  return doc
}
