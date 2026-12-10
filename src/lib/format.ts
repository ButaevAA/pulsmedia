import type { Locale } from './i18n'

const uzMonths = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']

/** "1-dekabr 2026" (uz), "1 декабря 2026" (ru), "1 December 2026" (en). Sana Asia/Samarkand bo‘yicha. */
export function formatDate(date: Date, locale: Locale): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Samarkand', year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(date)
    .reduce<Record<string, string>>((acc, p) => ((acc[p.type] = p.value), acc), {})
  const d = Number(parts.day)
  const m = Number(parts.month)
  const y = parts.year
  if (locale === 'uz') return `${d}-${uzMonths[m - 1]} ${y}`
  return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', {
    timeZone: 'Asia/Samarkand',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
    .format(date)
    .replace(/\s*г\.$/, '')
}

/** V26 formati: "12 029,22" (uz, ru), "12,029.22" (en). */
export function formatNumber(value: number, locale: Locale, fractionDigits = 2): string {
  const s = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'ru-RU', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
  // ru-RU bo‘sh joy sifatida NBSP (U+00A0) beradi; V26 dagi kabi oddiy bo‘shliq.
  return s.replace(/ | /g, ' ')
}

export function formatSigned(value: number, locale: Locale): string {
  const abs = formatNumber(Math.abs(value), locale)
  return (value > 0 ? '+' : value < 0 ? '-' : '') + abs
}

/** "06:10" (Asia/Samarkand, 24 soat). */
export function formatClock(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Samarkand' }).format(date)
}

/** V26 p24Metadata: sana yoki “sana, vaqt”; datetime atributi mos ravishda. */
export function publishedStamp(value: string | null | undefined, locale: Locale, dateOnly: boolean): { text: string; dateTime: string } | null {
  if (!value) return null
  const date = new Date(value)
  const iso = new Date(date.getTime() + 5 * 3600 * 1000).toISOString().replace(/\.\d{3}Z$/, '+05:00')
  return dateOnly ? { text: formatDate(date, locale), dateTime: iso.slice(0, 10) } : { text: `${formatDate(date, locale)}, ${formatClock(date)}`, dateTime: iso }
}
