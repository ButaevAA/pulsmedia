import { isLocale, type Locale } from './i18n'

/**
 * Har til uchun URL bo‘laklari (ASCII slug, PLAN.md 7.1 / T10).
 * Kalit — ichki nom, qiymat — o‘sha tildagi slug.
 */
export const pathSegments = {
  news: { uz: 'yangiliklar', ru: 'novosti', en: 'news' },
  editors: { uz: 'muharrir-tanlovi', ru: 'vybor-redaktsii', en: 'editors-picks' },
  banks: { uz: 'banklar', ru: 'banki', en: 'banks' },
  fintech: { uz: 'fintex', ru: 'fintekh', en: 'fintech' },
  payments: { uz: 'tolovlar', ru: 'platezhi', en: 'payments' },
  economy: { uz: 'iqtisodiyot', ru: 'ekonomika', en: 'economy' },
  ai: { uz: 'si', ru: 'ii', en: 'ai' },
  analysis: { uz: 'tahlil', ru: 'analitika', en: 'analysis' },
  explainers: { uz: 'amaliy-izoh', ru: 'razbory', en: 'explainers' },
  data: { uz: 'data', ru: 'data', en: 'data' },
  topics: { uz: 'mavzular', ru: 'temy', en: 'topics' },
  topic: { uz: 'mavzu', ru: 'tema', en: 'topic' },
  organization: { uz: 'tashkilot', ru: 'organizatsiya', en: 'organization' },
  currency: { uz: 'valyuta', ru: 'valyuta', en: 'currency' },
  digest: { uz: 'dayjest', ru: 'daydzhest', en: 'digest' },
  search: { uz: 'qidiruv', ru: 'poisk', en: 'search' },
  saved: { uz: 'saqlanganlar', ru: 'sokhranennoe', en: 'saved' },
  mypuls: { uz: 'mening-pulsim', ru: 'moi-puls', en: 'my-puls' },
  premium: { uz: 'premium', ru: 'premium', en: 'premium' },
  authors: { uz: 'authors', ru: 'authors', en: 'authors' },
  about: { uz: 'haqida', ru: 'o-proekte', en: 'about' },
  policy: { uz: 'tahririy-siyosat', ru: 'redaktsionnaya-politika', en: 'editorial-policy' },
  corrections: { uz: 'tuzatishlar', ru: 'ispravleniya', en: 'corrections' },
  contact: { uz: 'aloqa', ru: 'kontakty', en: 'contact' },
  product: { uz: 'mahsulot', ru: 'produkt', en: 'product' },
  document: { uz: 'hujjat', ru: 'dokument', en: 'document' },
  glossary: { uz: 'lugat', ru: 'slovar', en: 'glossary' },
  developers: { uz: 'api', ru: 'api', en: 'api' },
} as const satisfies Record<string, Record<Locale, string>>

export type PathKey = keyof typeof pathSegments

/** Ichki sahifa manzili, oxirida slash bilan: href('ru', 'banks') → /ru/banki/ */
export function href(locale: Locale, key?: PathKey, ...rest: string[]): string {
  const parts = [locale, ...(key ? [pathSegments[key][locale]] : []), ...rest].filter(Boolean)
  return '/' + parts.map(encodeURIComponent).join('/') + '/'
}

/** URL bo‘lagidan ichki nomni topadi (sahifa marshrutlari uchun). */
export function keyForSegment(locale: Locale, segment: string): PathKey | undefined {
  return (Object.keys(pathSegments) as PathKey[]).find((k) => pathSegments[k][locale] === segment)
}

/** Faqat ichki sahifalari bor bo‘laklar: /{til}/{bo‘lak}/ ildizida sahifa yo‘q (404). */
const NO_ROOT_PAGE: readonly PathKey[] = ['topic', 'organization', 'currency', 'authors', 'product', 'document']

/**
 * Til tanlovining zaxira manzili (sahifa o‘z tarjimalarini bermaganda, masalan server HTML’ida).
 * Bo‘lim/ro‘yxat sahifasi — o‘sha tildagi shu sahifa; valyuta — o‘sha kod (kodlar tillarda bir xil);
 * ildizi yo‘q boshqa sahifalar (muallif, tashkilot, mavzu…) — o‘sha tilning bosh sahifasi, 404 havola emas.
 */
export function switchLocaleFallback(pathname: string, target: Locale): string {
  const [, current, first, second] = pathname.split('/')
  if (!isLocale(current) || !first) return href(target)
  const key = keyForSegment(current, decodeURIComponent(first))
  if (!key) return href(target)
  if (!NO_ROOT_PAGE.includes(key)) return href(target, key)
  if (key === 'currency' && second) return href(target, key, decodeURIComponent(second))
  return href(target)
}

export const TELEGRAM_URL = 'https://t.me/pulsnotes'
export const FIMPLE_URL = 'https://fimple.co.uk/'
export const FOUNDER_SLUG = 'abdulla-butaev'
/** “Puls tahririyati” muallif sahifasi (V26 footer: #/author/editorial). */
export const EDITORIAL_SLUG = 'puls-tahririyati'

/** Bo‘lim kalitlari (maqola URL’ining birinchi bo‘lagi). */
export const SECTION_KEYS = ['banks', 'fintech', 'payments', 'economy', 'ai'] as const
export type SectionKey = (typeof SECTION_KEYS)[number]

export function sectionKeyForSegment(locale: Locale, segment: string): SectionKey | undefined {
  return SECTION_KEYS.find((k) => pathSegments[k][locale] === segment)
}

/** Maqola manzili: /{til}/{bo‘lim}/{slug}/ (PLAN.md 7.1). */
export function articleHref(locale: Locale, section: string | undefined, slug: string | undefined | null): string {
  if (!section || !slug || !(SECTION_KEYS as readonly string[]).includes(section)) return href(locale)
  return href(locale, section as SectionKey, slug)
}

/** Dayjest nashrlari: Tongi Puls (ertalab) va Kechki Puls (kechqurun). */
export const DIGEST_KINDS = ['morning', 'evening'] as const
export type DigestKind = (typeof DIGEST_KINDS)[number]

/** Dayjest turi URL bo‘lagi: /uz/dayjest/tongi/, /ru/daydzhest/utrenniy/, /en/digest/morning/. */
export const digestKindSegments = {
  morning: { uz: 'tongi', ru: 'utrenniy', en: 'morning' },
  evening: { uz: 'kechki', ru: 'vecherniy', en: 'evening' },
} as const satisfies Record<DigestKind, Record<Locale, string>>

export function digestKindForSegment(locale: Locale, segment: string): DigestKind | undefined {
  return DIGEST_KINDS.find((k) => digestKindSegments[k][locale] === segment)
}

/** Dayjest manzili: arxiv (/uz/dayjest/), tur bo‘yicha so‘nggi nashr (/uz/dayjest/tongi/) yoki aniq nashr (/uz/dayjest/tongi/2026-11-28/). */
export function digestHref(locale: Locale, kind?: DigestKind, date?: string): string {
  if (!kind) return href(locale, 'digest')
  return href(locale, 'digest', digestKindSegments[kind][locale], ...(date ? [date] : []))
}
