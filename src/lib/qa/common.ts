import { locales, type Locale } from '../i18n'
import { href, SECTION_KEYS, type SectionKey } from '../routes'

/**
 * SEO/GEO QA ish ro‘yxati (PLAN.md 7.6, 12; addendum 12 “SEO/GEO QA” ekrani) uchun umumiy turlar.
 * Hujjatlar Payload’dan `locale: 'all'` bilan olinadi: tarjima qilinadigan maydon `{ uz, ru, en }` ko‘rinishida keladi.
 * Hamma funksiyalar sof (DB’ga murojaat qilmaydi) va maydonlarni ehtiyotkorlik bilan o‘qiydi.
 */
export type LocMap<T> = Partial<Record<Locale, T | null>> | T | null | undefined

export type QaRel = number | string | { id?: number | string; [k: string]: unknown } | null | undefined

export type QaArticle = {
  id: number | string
  title?: LocMap<string>
  slug?: LocMap<string>
  lead?: LocMap<string>
  seoTitle?: LocMap<string>
  seoDescription?: LocMap<string>
  translationStatus?: LocMap<string>
  body?: LocMap<unknown>
  cover?: QaRel
  section?: QaRel
  liveLocales?: string[] | null
  _status?: string | null
  workflow?: string | null
  readiness?: unknown
  sources?: { name?: string | null; url?: string | null; checkedAt?: string | null; ref?: QaRel }[] | null
  facts?: { claim?: LocMap<string>; checkedAt?: string | null; sourceRef?: QaRel }[] | null
  updatedAt?: string | null
}

export type QaAuthor = {
  id: number | string
  name?: LocMap<string>
  slug?: string | null
  kind?: string | null
  isFounder?: boolean | null
  shortBio?: LocMap<string>
  bio?: LocMap<unknown>
  bioReviewedAt?: string | null
}

/** Admin va public havolalar (har jadval qatorida). */
export type ArticleRef = { id: number | string; title: string; adminUrl: string; publicUrls: { locale: Locale; url: string }[] }

/** Maqolaning public manzili (routes.ts href bilan); bo‘lim yoki slug bo‘lmasa null. */
export function articleUrl(l: Locale, sectionKey: string | undefined, slug: string | undefined): string | null {
  if (!sectionKey || !slug || !(SECTION_KEYS as readonly string[]).includes(sectionKey)) return null
  return href(l, sectionKey as SectionKey, slug)
}

export const ADMIN_ROUTE = '/admin'
export const adminArticleUrl = (id: number | string) => `${ADMIN_ROUTE}/collections/articles/${id}`
export const adminAuthorUrl = (id: number | string) => `${ADMIN_ROUTE}/collections/authors/${id}`

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** `{ uz, ru, en }` ko‘rinishidagi qiymatmi (bo‘sh obyekt ham — hech bir til to‘ldirilmagan). */
export function isLocaleMap(v: unknown): v is Partial<Record<Locale, unknown>> {
  if (!isObj(v)) return false
  const keys = Object.keys(v)
  return keys.every((k) => (locales as readonly string[]).includes(k))
}

/** Tarjima qilinadigan maydonning shu tildagi qiymati (bitta til bilan olingan hujjatda — qiymatning o‘zi). */
export function loc<T>(v: LocMap<T>, l: Locale): T | undefined {
  if (v == null) return undefined
  if (isLocaleMap(v)) return ((v as Partial<Record<Locale, T | null>>)[l] ?? undefined) as T | undefined
  return v as T
}

export const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

export const relId = (r: QaRel): number | string | undefined => (isObj(r) ? (r.id as number | string | undefined) : (r ?? undefined))

export function liveLocalesOf(a: Pick<QaArticle, 'liveLocales'>): Locale[] {
  return locales.filter((l) => (a.liveLocales ?? []).includes(l))
}

/** Bo‘lim kaliti: populyatsiya qilingan bo‘lim yoki id → kalit xaritasi orqali. */
export function sectionKeyOf(a: Pick<QaArticle, 'section'>, sectionKeys?: Map<string, string>): string | undefined {
  const s = a.section
  if (isObj(s) && typeof s.key === 'string') return s.key
  const id = relId(s)
  return id != null ? sectionKeys?.get(String(id)) : undefined
}

export function articleTitle(a: Pick<QaArticle, 'title' | 'slug' | 'id'>): string {
  for (const l of locales) {
    const t = str(loc(a.title, l))
    if (t) return t
  }
  for (const l of locales) {
    const s = str(loc(a.slug, l))
    if (s) return s
  }
  return `#${a.id}`
}

export function articleRef(a: QaArticle, sectionKeys?: Map<string, string>): ArticleRef {
  const key = sectionKeyOf(a, sectionKeys)
  const publicUrls = a._status === 'published'
    ? liveLocalesOf(a).flatMap((l) => {
        const url = articleUrl(l, key, str(loc(a.slug, l)) || undefined)
        return url ? [{ locale: l, url }] : []
      })
    : []
  return { id: a.id, title: articleTitle(a), adminUrl: adminArticleUrl(a.id), publicUrls }
}

export const normText = (s: string | null | undefined) => (s ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

export const DAY_MS = 24 * 60 * 60 * 1000
