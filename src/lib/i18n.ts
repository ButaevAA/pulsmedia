export const locales = ['uz', 'ru', 'en'] as const
export type Locale = (typeof locales)[number]
export const defaultLocale: Locale = 'uz'

export const localeMeta: Record<Locale, { label: string; short: string; htmlLang: string; ogLocale: string }> = {
  uz: { label: 'O‘zbekcha', short: 'UZ', htmlLang: 'uz', ogLocale: 'uz_UZ' },
  ru: { label: 'Русский', short: 'RU', htmlLang: 'ru', ogLocale: 'ru_RU' },
  en: { label: 'English', short: 'EN', htmlLang: 'en', ogLocale: 'en_US' },
}

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value)
}

/** Nashrning vaqt zonasi: Asia/Samarkand (UTC+5). */
export const TIME_ZONE = 'Asia/Samarkand'

/** Sanani +05:00 ofset bilan ISO 8601 ko‘rinishida beradi (JSON-LD, sitemap). */
export function toIsoWithOffset(date: Date): string {
  const shifted = new Date(date.getTime() + 5 * 60 * 60 * 1000)
  return shifted.toISOString().replace(/\.\d{3}Z$/, '+05:00')
}
