import type { Locale } from './i18n'
import { isLocale } from './i18n'

/** CMS jonli ko‘rinishi manzili (draft rejimini yoqadigan marshrut orqali). */
export const previewURL = (path: string) => `/preview/?path=${encodeURIComponent(path)}`

/** Payload livePreview’dagi locale ({ code } yoki satr) → sayt tili. */
export function previewLocale(locale: unknown): Locale {
  const code = typeof locale === 'string' ? locale : (locale as { code?: string } | undefined)?.code
  return code && isLocale(code) ? code : 'uz'
}
