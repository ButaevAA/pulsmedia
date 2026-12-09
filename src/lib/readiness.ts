import type { Locale } from './i18n'
import { locales } from './i18n'

/**
 * Nashrga tayyorlik qoidalari (PLAN.md 6, 7.5, T3). Bular puls. tahririyat qoidalari, Google talabi emas.
 * Natija: Tayyor / Tuzatish kerak (to‘suvchi) / Tekshirish kerak (ogohlantirish).
 */
export type Issue = { code: string; locale?: Locale; message: string }
export type Readiness = { status: 'ready' | 'fix' | 'review'; blocking: Issue[]; warnings: Issue[]; publishLocales: Locale[]; readyLocales: Locale[] }

export type ArticleVariant = {
  title?: string | null
  slug?: string | null
  lead?: string | null
  bodyText?: string | null
  keyPoints?: string[] | null
  seoTitle?: string | null
  seoDescription?: string | null
  coverAlt?: string | null
  translationStatus?: string | null
}

export type ArticleForCheck = {
  format?: string | null
  section?: unknown
  authorsCount: number
  hasCover: boolean
  sourcesCount: number
  robots?: { noindex?: boolean | null; nosnippet?: boolean | null } | null
  exception?: { enabled?: boolean | null; reason?: string | null } | null
  variants: Partial<Record<Locale, ArticleVariant>>
  /** Boshqa materiallarda band bo‘lgan sluglar (til bo‘yicha). */
  slugConflicts?: Partial<Record<Locale, boolean>>
}

const DESCRIPTION_SOFT_MAX = 170
const TITLE_SOFT_MAX = 70

export function checkReadiness(a: ArticleForCheck): Readiness {
  const blocking: Issue[] = []
  const warnings: Issue[] = []

  if (!a.section) blocking.push({ code: 'section', message: 'Bo‘lim tanlanmagan.' })
  if (!a.format) blocking.push({ code: 'format', message: 'Janr (format) tanlanmagan.' })
  if (a.authorsCount < 1) blocking.push({ code: 'author', message: 'Muallif ko‘rsatilmagan (shaxs yoki Puls tahririyati).' })
  if (!a.hasCover) warnings.push({ code: 'cover', message: 'Muqova rasmi yo‘q.' })
  if (a.format === 'news' && a.sourcesCount < 1) blocking.push({ code: 'source', message: 'Yangilik uchun kamida bitta manba kerak.' })
  if (a.robots?.noindex) blocking.push({ code: 'noindex', message: 'Maqolada noindex yoqilgan: nashr qilinadigan maqola indekslanishi kerak.' })
  if (a.robots?.nosnippet) blocking.push({ code: 'nosnippet', message: 'Maqolada nosnippet yoqilgan.' })

  const ready: Locale[] = []
  for (const l of locales) {
    const v = a.variants[l]
    const isReady = v?.translationStatus === 'ready'
    if (!isReady) continue
    ready.push(l)
    const need = (cond: unknown, code: string, message: string) => !cond && blocking.push({ code, locale: l, message })
    need(v?.title?.trim(), 'title', 'Sarlavha bo‘sh.')
    need(v?.slug?.trim(), 'slug', 'Slug bo‘sh.')
    need(v?.lead?.trim(), 'lead', 'Qisqa kirish (lead) bo‘sh.')
    need(v?.bodyText?.trim(), 'body', 'Matn bo‘sh.')
    need(v?.keyPoints?.some((k) => k?.trim()), 'keyPoints', 'Asosiy fikrlar yo‘q.')
    if (a.slugConflicts?.[l]) blocking.push({ code: 'slugConflict', locale: l, message: 'Bu slug boshqa materialda band.' })
    if (a.hasCover && !v?.coverAlt?.trim()) warnings.push({ code: 'alt', locale: l, message: 'Muqova uchun alt matn yo‘q.' })
    const title = v?.seoTitle || v?.title || ''
    if (title.length > TITLE_SOFT_MAX) warnings.push({ code: 'titleLong', locale: l, message: `Sarlavha qidiruv natijasida qisqarishi mumkin (${title.length} belgi; maslahat).` })
    const desc = v?.seoDescription || v?.lead || ''
    if (desc.length > DESCRIPTION_SOFT_MAX) warnings.push({ code: 'descLong', locale: l, message: `Tavsif uzun (${desc.length} belgi; maslahat).` })
  }

  const missing = locales.filter((l) => !ready.includes(l))
  if (ready.length === 0) {
    blocking.push({ code: 'noLocale', message: 'Hech bir til “tayyor” deb belgilanmagan.' })
  } else if (missing.length > 0) {
    const ex = a.exception
    if (ex?.enabled && ex.reason?.trim()) {
      warnings.push({ code: 'exception', message: `Istisno: faqat ${ready.join(', ').toUpperCase()} nashr qilinadi. Sabab: ${ex.reason.trim()}` })
    } else {
      blocking.push({
        code: 'locales',
        message: `Tayyor emas: ${missing.join(', ').toUpperCase()}. Odatda uch til birga nashr qilinadi; istisno uchun muharrir sabab yozadi.`,
      })
    }
  }

  return {
    status: blocking.length ? 'fix' : warnings.length ? 'review' : 'ready',
    blocking,
    warnings,
    publishLocales: blocking.length ? [] : ready,
    readyLocales: ready,
  }
}
