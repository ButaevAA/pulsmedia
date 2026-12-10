import { APIError, type CollectionAfterChangeHook, type CollectionBeforeChangeHook, type CollectionBeforeValidateHook, type PayloadRequest } from 'payload'

import { isLocale, locales, type Locale } from '../lib/i18n'
import { lexicalToText, readingMinutes } from '../lib/lexical'
import { checkReadiness, type ArticleVariant } from '../lib/readiness'
import { pathSegments } from '../lib/routes'
import { slugify } from '../lib/slugify'

type Loc<T> = Partial<Record<Locale, T>> | T | undefined | null
const LOCALIZED = ['title', 'lead', 'keyPoints', 'body', 'translationStatus', 'slug', 'seoTitle', 'seoDescription', 'correctionNote'] as const

const currentLocale = (req: PayloadRequest): Locale => (isLocale(req.locale as string) ? (req.locale as Locale) : 'uz')
const pick = <T>(v: Loc<T>, l: Locale): T | undefined =>
  v && typeof v === 'object' && !Array.isArray(v) && l in (v as object) ? (v as Record<Locale, T>)[l] : undefined
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id?: unknown }).id : v)

export const articleBeforeValidate: CollectionBeforeValidateHook = ({ data }) => {
  if (data && !data.slug && typeof data.title === 'string' && data.title.trim()) data.slug = slugify(data.title)
  else if (data && typeof data.slug === 'string') data.slug = slugify(data.slug)
  return data
}

/** Materialning maqola URL’i: /{til}/{bo‘lim}/{slug}/ */
export function articlePath(locale: Locale, sectionKey: string | undefined, slug: string | undefined): string | null {
  if (!sectionKey || !slug) return null
  const seg = (pathSegments as Record<string, Record<Locale, string>>)[sectionKey]?.[locale]
  return seg ? `/${locale}/${seg}/${slug}/` : null
}

async function sectionKey(req: PayloadRequest, section: unknown): Promise<string | undefined> {
  if (section && typeof section === 'object' && 'key' in section) return (section as { key: string }).key
  const id = idOf(section)
  if (!id) return undefined
  const s = await req.payload.findByID({ collection: 'sections', id: id as number, depth: 0, req }).catch(() => null)
  return (s as { key?: string } | null)?.key
}

export const articleBeforeChange: CollectionBeforeChangeHook = async ({ data, req, originalDoc, operation }) => {
  const locale = currentLocale(req)
  const user = req.user as { id: number; role?: string } | null
  if (operation === 'create' && user) data.createdBy = user.id

  // Barcha tillardagi joriy holat + shu so‘rovdagi o‘zgarishlar.
  const full = originalDoc?.id
    ? ((await req.payload.findByID({ collection: 'articles', id: originalDoc.id, locale: 'all', draft: true, depth: 1, req }).catch(() => null)) as Record<string, unknown> | null)
    : null
  const merged: Record<string, unknown> = { ...(full ?? {}), ...data }
  for (const key of LOCALIZED) {
    const base = (full?.[key] && typeof full[key] === 'object' && !Array.isArray(full[key]) ? (full[key] as object) : {}) as Record<string, unknown>
    merged[key] = key in data ? { ...base, [locale]: data[key] } : base
  }

  const coverDoc = typeof merged.cover === 'object' ? (merged.cover as { alt?: Loc<string> } | null) : null
  const variants: Partial<Record<Locale, ArticleVariant>> = {}
  for (const l of locales) {
    const kp = pick(merged.keyPoints as Loc<Array<{ text?: string }>>, l)
    variants[l] = {
      title: pick(merged.title as Loc<string>, l),
      slug: pick(merged.slug as Loc<string>, l),
      lead: pick(merged.lead as Loc<string>, l),
      bodyText: lexicalToText(pick(merged.body as Loc<unknown>, l)),
      keyPoints: kp?.map((k) => k.text ?? ''),
      seoTitle: pick(merged.seoTitle as Loc<string>, l),
      seoDescription: pick(merged.seoDescription as Loc<string>, l),
      coverAlt: coverDoc ? (typeof coverDoc.alt === 'string' ? coverDoc.alt : pick(coverDoc.alt, l)) : null,
      translationStatus: pick(merged.translationStatus as Loc<string>, l),
    }
  }

  // Slug to‘qnashuvi (har til uchun).
  const slugConflicts: Partial<Record<Locale, boolean>> = {}
  for (const l of locales) {
    const slug = variants[l]?.slug
    if (!slug) continue
    const found = await req.payload.find({
      collection: 'articles',
      locale: l,
      draft: true,
      depth: 0,
      limit: 1,
      where: { and: [{ slug: { equals: slug } }, ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : [])] },
      req,
    })
    slugConflicts[l] = found.totalDocs > 0
  }

  const readiness = checkReadiness({
    format: merged.format as string,
    section: merged.section,
    authorsCount: Array.isArray(merged.authors) ? merged.authors.length : 0,
    hasCover: !!merged.cover,
    sourcesCount: Array.isArray(merged.sources) ? merged.sources.length : 0,
    robots: merged.robots as { noindex?: boolean },
    exception: merged.publishException as { enabled?: boolean; reason?: string },
    variants,
    slugConflicts,
  })
  const fixture = !!req.context?.fixture
  // Test bazasi (V26 namunalari): to‘suvchi muammo bo‘lsa ham tayyor tillar ko‘rsatiladi.
  data.readiness = { ...readiness, ...(fixture ? { publishLocales: readiness.readyLocales } : {}), checkedAt: new Date().toISOString() }
  data.liveLocales = fixture ? readiness.readyLocales : readiness.publishLocales
  const text = variants[locale]?.bodyText
  if (text) data.readingTime = readingMinutes(text)

  if (data._status === 'published') {
    if (user?.role === 'author') throw new APIError('Muallif nashr qila olmaydi: material muharrir tasdig‘iga yuboriladi.', 403)
    // Faqat lokal API (seed skriptlari) context.fixture qo‘ya oladi; REST/GraphQL orqali mumkin emas.
    if (readiness.blocking.length && !fixture) {
      const list = readiness.blocking.map((i) => (i.locale ? `[${i.locale.toUpperCase()}] ` : '') + i.message).join(' ')
      throw new APIError(`Nashrga tayyor emas: ${list}`, 400)
    }
    if (user) data.approvedBy = user.id
    const now = new Date().toISOString()
    if (!full?.firstPublishedAt && !data.firstPublishedAt) data.firstPublishedAt = now
    if (!data.publishedAt && !full?.publishedAt) data.publishedAt = now
    data.workflow = 'approved'
  }
  return data
}

export const articleAfterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, req }) => {
  if (doc._status !== 'published') return doc
  const locale = currentLocale(req)
  const key = await sectionKey(req, doc.section)
  const prevKey = previousDoc?.section ? await sectionKey(req, previousDoc.section) : key
  const now = articlePath(locale, key, doc.slug)
  const before = previousDoc?._status === 'published' ? articlePath(locale, prevKey, previousDoc.slug) : null

  // Slug yoki bo‘lim o‘zgarsa: 301 (PLAN.md 7.1).
  if (before && now && before !== now) {
    await req.payload.delete({ collection: 'redirects', where: { from: { equals: now } }, req }).catch(() => null)
    const existing = await req.payload.find({ collection: 'redirects', where: { from: { equals: before } }, limit: 1, req })
    if (existing.totalDocs) await req.payload.update({ collection: 'redirects', id: existing.docs[0].id, data: { to: now }, req })
    else await req.payload.create({ collection: 'redirects', data: { from: before, to: now, reason: 'slug' }, req })
    // Eski manzilga yo‘naltirilgan zanjirlarni yangi manzilga qisqartirish.
    const chained = await req.payload.find({ collection: 'redirects', where: { to: { equals: before } }, limit: 100, req })
    for (const r of chained.docs) await req.payload.update({ collection: 'redirects', id: r.id, data: { to: now }, req })
  }

  try {
    const { revalidatePath } = await import('next/cache')
    if (now) revalidatePath(now)
    if (before) revalidatePath(before)
    revalidatePath(`/${locale}/`, 'layout')
  } catch {
    // Next.js tashqarisida (CLI, seed) cache yo‘q.
  }
  return doc
}
