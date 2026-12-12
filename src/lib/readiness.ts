import type { Locale } from './i18n'
import { locales } from './i18n'
import { EXCEPTION_REASON_MIN, exceptionReasonOk } from './workflow'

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
  /** Ulashish rasmi (shu til uchun) bormi va uning alt matni. */
  hasOgImage?: boolean
  ogImageAlt?: string | null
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
  /** Boshqa materialda aynan shu meta description / sarlavha bor (til bo‘yicha). */
  duplicateDescriptions?: Partial<Record<Locale, boolean>>
  duplicateTitles?: Partial<Record<Locale, boolean>>
  /** Tahririy holat “Tasdiqlangan”mi. undefined — tekshirilmaydi (masalan, test bazasi). */
  approved?: boolean
}

const DESCRIPTION_SOFT_MAX = 170
const DESCRIPTION_SOFT_MIN = 50
const TITLE_SOFT_MAX = 70
/** Kartochka va ulashishdagi preview (lead) uchun maslahat chegarasi. */
const PREVIEW_SOFT_MAX = 300
const norm = (s: string | null | undefined) => (s ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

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
  if (a.approved === false) blocking.push({ code: 'workflow', message: 'Tasdiqlanmagan holat: nashrdan oldin muharrir materialni “Tasdiqlangan” holatiga o‘tkazadi.' })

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
    const seoDesc = v?.seoDescription?.trim()
    if (seoDesc) {
      const otherDescs = locales.filter((o) => o !== l).map((o) => norm(a.variants[o]?.seoDescription)).filter(Boolean)
      if (seoDesc.length < DESCRIPTION_SOFT_MIN || norm(seoDesc) === norm(v?.title) || otherDescs.includes(norm(seoDesc))) {
        warnings.push({ code: 'descGeneric', locale: l, message: 'Meta description umumiy: juda qisqa, sarlavhani takrorlaydi yoki boshqa til bilan bir xil. Material mazmunini aniq yozing.' })
      }
    }
    if (a.duplicateDescriptions?.[l]) warnings.push({ code: 'descDuplicate', locale: l, message: 'Aynan shu meta description boshqa materialda ham bor.' })
    if (a.duplicateTitles?.[l]) warnings.push({ code: 'titleDuplicate', locale: l, message: 'Aynan shu sarlavha boshqa materialda ham bor.' })
    const preview = v?.lead?.trim() ?? ''
    if (preview.length > PREVIEW_SOFT_MAX) warnings.push({ code: 'previewLong', locale: l, message: `Preview (lead) juda uzun (${preview.length} belgi; ${PREVIEW_SOFT_MAX} gacha tavsiya).` })
    if (v?.hasOgImage && !v?.ogImageAlt?.trim()) warnings.push({ code: 'ogAlt', locale: l, message: 'Ulashish rasmi uchun alt matn yo‘q.' })
  }

  const missing = locales.filter((l) => !ready.includes(l))
  if (ready.length === 0) {
    blocking.push({ code: 'noLocale', message: 'Hech bir til “tayyor” deb belgilanmagan.' })
  } else if (missing.length > 0) {
    const ex = a.exception
    if (ex?.enabled && ex.reason?.trim() && !exceptionReasonOk(ex.reason)) {
      blocking.push({ code: 'exceptionReason', message: `Istisno sababi juda qisqa (kamida ${EXCEPTION_REASON_MIN} belgi).` })
    } else if (ex?.enabled && exceptionReasonOk(ex.reason)) {
      warnings.push({ code: 'exception', message: `Istisno: faqat ${ready.join(', ').toUpperCase()} nashr qilinadi. Sabab: ${(ex.reason ?? '').trim()}` })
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

export type LocaleStatus = {
  locale: Locale
  /** Tayyor / Tuzatish kerak / Tekshirish kerak; `excluded` — istisno bilan nashr qilinmaydigan til. */
  status: Readiness['status'] | 'excluded'
  blocking: Issue[]
  warnings: Issue[]
}

/** Umumiy (tilga bog‘liq bo‘lmagan) kontent muammolari har tilning holatiga ta’sir qiladi; nashr shartlari alohida. */
const PUBLISH_CODES = new Set(['workflow', 'locales', 'noLocale', 'exception', 'exceptionReason'])

/** Saqlangan tekshiruvdan har til uchun holat (admin “Nashrga tayyorlik” paneli uchun). */
export function localeStatuses(r: Pick<Readiness, 'blocking' | 'warnings' | 'readyLocales'>): LocaleStatus[] {
  const excepted = r.warnings.some((i) => i.code === 'exception')
  return locales.map((l) => {
    const marked = r.readyLocales?.includes(l)
    const blocking = r.blocking.filter((i) => (i.locale ? i.locale === l : !PUBLISH_CODES.has(i.code)))
    const warnings = r.warnings.filter((i) => (i.locale ? i.locale === l : !PUBLISH_CODES.has(i.code)))
    if (!marked) {
      if (excepted) return { locale: l, status: 'excluded', blocking: [], warnings: [] }
      return { locale: l, status: 'fix', blocking: [{ code: 'notReady', locale: l, message: 'Til “Tayyor” deb belgilanmagan (Tillar yorlig‘i).' }, ...blocking], warnings }
    }
    return { locale: l, status: blocking.length ? 'fix' : warnings.length ? 'review' : 'ready', blocking, warnings }
  })
}

/** Nashrni to‘xtatadigan umumiy shartlar (tasdiq, uch til qoidasi, istisno). */
export const publishIssues = (r: Pick<Readiness, 'blocking' | 'warnings'>) => ({
  blocking: r.blocking.filter((i) => !i.locale && PUBLISH_CODES.has(i.code)),
  warnings: r.warnings.filter((i) => !i.locale && PUBLISH_CODES.has(i.code)),
})
