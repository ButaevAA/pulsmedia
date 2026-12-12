/**
 * Entity alias / transliteratsiya resolver (PLAN.md 12.2 qaror 2, addendum 5).
 *
 * “Open Bank”, “Openbank”, “Опен Банк”, “OPEN-BANK” — bitta kalit (`openbank`). Qoidalar:
 * - kichik harf, kirill → lotin (o‘zbek va rus), o‘ / o' / oʻ / g‘ farqi yo‘q (search-norm.ts bilan bir xil asos);
 * - bo‘shliq, defis, tinish belgilari olib tashlanadi;
 * - transliteratsiya farqlari yig‘iladi: x/kh/h → h, q/c → k, ts → s (Халқ банк = Xalq banki = Khalk bank, Октобанк = Octobank).
 *
 * Modul sof (payload/next importisiz): vitest uni to‘g‘ridan-to‘g‘ri sinaydi; admin hook va endpoint shu yerdan foydalanadi.
 */
import { norm } from './search-norm'

/** Bitta so‘z yoki ibora uchun solishtirish kaliti (bo‘shliqsiz). */
export function entityKey(value: unknown): string {
  return foldWord(norm(value).replace(/\s+/g, ''))
}

/** Transliteratsiya farqlarini yig‘ish (so‘z ichida). */
function foldWord(w: string): string {
  return w.replace(/kh/g, 'h').replace(/x/g, 'h').replace(/q/g, 'k').replace(/ts/g, 's').replace(/ck/g, 'k').replace(/c/g, 'k')
}

/** Matnni normallashtirilgan so‘zlarga ajratish. */
export function entityTokens(text: unknown): string[] {
  return norm(text)
    .split(' ')
    .filter(Boolean)
    .map(foldWord)
}

/** Resolver ko‘radigan tashkilot maydonlari (har biri ixtiyoriy; lokalizatsiya qilingan maydon — string yoki {uz, ru, en}). */
export type ResolvableEntity = {
  id: number | string
  slug?: string | null
  name?: unknown
  legalName?: unknown
  brandName?: string | null
  aliases?: { value?: string | null }[] | null
}

/** Lokalizatsiya qilingan qiymatdan barcha tillardagi matnlar. */
const allLocales = (v: unknown): string[] => {
  if (typeof v === 'string') return [v]
  if (v && typeof v === 'object') return Object.values(v as Record<string, unknown>).filter((x): x is string => typeof x === 'string')
  return []
}

/** Entity’ning barcha nomlari (asl ko‘rinishda, takrorlarsiz). */
export function entityNames(e: ResolvableEntity): string[] {
  const out = [...allLocales(e.name), ...allLocales(e.legalName), e.brandName ?? '', e.slug ?? '', ...(e.aliases ?? []).map((a) => a?.value ?? '')]
  return out.map((s) => s.trim()).filter((s, i, a) => s && a.indexOf(s) === i)
}

/** Entity’ning solishtirish kalitlari. */
export function entityKeys(e: ResolvableEntity): string[] {
  return entityNames(e)
    .map(entityKey)
    .filter((k, i, a) => k && a.indexOf(k) === i)
}

/** So‘rovni (nom, alias, slug, kirillcha yozuv) entity’ga moslash: aniq kalit mosligi. */
export function resolveEntity<T extends ResolvableEntity>(query: string, entities: readonly T[]): T[] {
  const key = entityKey(query)
  if (!key) return []
  return entities.filter((e) => entityKeys(e).includes(key))
}

/** Matnda nom uchraganda so‘z oxiridagi qo‘shimchalar (o‘zbek kelishiklari, rus kelishiklari — lotinda). */
const SUFFIXES = ['larning', 'larga', 'lari', 'lar', 'ning', 'dagi', 'dan', 'da', 'ga', 'ka', 'ni', 'om', 'oy', 'ov', 'e', 'u', 'a']
/** Bir harfli qo‘shimcha faqat uzun nomlarda (Капиталбанка → kapitalbank; “bank” + “a” emas). */
const MIN_KEY_FOR_SHORT_SUFFIX = 6
/** Juda qisqa kalitlar (masalan, “mb”) matnda shovqin beradi. */
export const MIN_MENTION_KEY = 4
/** Ko‘p so‘zli nomlar uchun eng ko‘p so‘z soni. */
const MAX_WORDS = 5

function matchesWithSuffix(candidate: string, key: string): boolean {
  if (candidate === key) return true
  if (!candidate.startsWith(key)) return false
  const rest = candidate.slice(key.length)
  if (!SUFFIXES.includes(rest)) return false
  return rest.length > 1 || key.length >= MIN_KEY_FOR_SHORT_SUFFIX
}

export type EntityMention<T> = { entity: T; matched: string }

/**
 * Matnda tilga olingan entity’lar (bog‘lash taklifi uchun; hech qachon avtomatik bog‘lanmaydi).
 * So‘zlar chegarasida qidiriladi: ketma-ket 1–5 so‘z birlashmasi nom kalitiga teng bo‘lsa (oxirgi so‘zda kelishik qo‘shimchasi bo‘lishi mumkin).
 * “Open Bank” matnda “Openbank” aliasiga, “Опен Банк” esa ikkalasiga mos keladi.
 */
export function findEntityMentions<T extends ResolvableEntity>(text: string, entities: readonly T[]): EntityMention<T>[] {
  const raw = norm(text).split(' ').filter(Boolean)
  const tokens = raw.map(foldWord)
  if (!tokens.length) return []
  const out: EntityMention<T>[] = []
  for (const e of entities) {
    const keys = entityKeys(e).filter((k) => k.length >= MIN_MENTION_KEY)
    let found: string | null = null
    for (let i = 0; i < tokens.length && !found; i++) {
      let joined = ''
      for (let n = 0; n < MAX_WORDS && i + n < tokens.length && !found; n++) {
        joined += tokens[i + n]
        const hit = keys.find((k) => matchesWithSuffix(joined, k))
        if (hit) found = raw.slice(i, i + n + 1).join(' ')
      }
    }
    if (found) out.push({ entity: e, matched: found })
  }
  return out
}
