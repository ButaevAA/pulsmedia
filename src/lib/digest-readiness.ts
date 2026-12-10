import type { Locale } from './i18n'
import { locales } from './i18n'
import type { Issue, Readiness } from './readiness'

/**
 * Dayjest nashrining tayyorligi (materiallar qoidasining qisqa varianti, src/lib/readiness.ts):
 * har til alohida “Tayyor” belgilanadi; tayyor tilda har bandning sarlavhasi va qisqa mazmuni bo‘lishi shart.
 * Odatda uch til birga nashr qilinadi; kamroq til uchun muharrir sabab yozadi (istisno).
 */
export type DigestItemVariant = { title?: string | null; summary?: string | null }

export type DigestForCheck = {
  kind?: string | null
  date?: string | null
  publishedAt?: string | null
  itemsCount: number
  /** Har band uchun: shu band materiali shu tilda nashr qilinganmi. */
  articleLive: Array<Partial<Record<Locale, boolean>>>
  exception?: { enabled?: boolean | null; reason?: string | null } | null
  variants: Partial<Record<Locale, { translationStatus?: string | null; items: DigestItemVariant[] }>>
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function isValidDate(value: string | null | undefined): value is string {
  if (!value || !DATE_RE.test(value)) return false
  const d = new Date(`${value}T12:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

export function checkDigestReadiness(d: DigestForCheck): Readiness {
  const blocking: Issue[] = []
  const warnings: Issue[] = []
  if (!d.kind) blocking.push({ code: 'kind', message: 'Nashr turi (Tongi / Kechki Puls) tanlanmagan.' })
  if (!isValidDate(d.date)) blocking.push({ code: 'date', message: 'Nashr sanasi YYYY-MM-DD ko‘rinishida bo‘lishi kerak.' })
  if (d.itemsCount < 1) blocking.push({ code: 'items', message: 'Nashrda kamida bitta band bo‘lishi kerak.' })

  const ready: Locale[] = []
  for (const l of locales) {
    const v = d.variants[l]
    if (v?.translationStatus !== 'ready') continue
    ready.push(l)
    v.items.forEach((item, i) => {
      if (!item.title?.trim()) blocking.push({ code: 'itemTitle', locale: l, message: `${i + 1}-band: sarlavha bo‘sh.` })
      if (!item.summary?.trim()) blocking.push({ code: 'itemSummary', locale: l, message: `${i + 1}-band: qisqa mazmun bo‘sh.` })
      if (d.articleLive[i] && !d.articleLive[i]![l]) warnings.push({ code: 'itemArticle', locale: l, message: `${i + 1}-band materiali bu tilda nashr qilinmagan: band saytda havolasiz ko‘rsatiladi.` })
    })
  }

  const missing = locales.filter((l) => !ready.includes(l))
  if (ready.length === 0) {
    blocking.push({ code: 'noLocale', message: 'Hech bir til “tayyor” deb belgilanmagan.' })
  } else if (missing.length > 0) {
    const ex = d.exception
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
