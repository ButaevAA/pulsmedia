/**
 * Moliyaviy mahsulotlar: sof yordamchi funksiyalar (payload/next importisiz — vitest to‘g‘ridan-to‘g‘ri sinaydi).
 * - joriy shartlar va tarix tanlovi (amal qilish sanalari bo‘yicha);
 * - shart qiymatini ko‘rsatish (raqam + birlik + valyuta yoki matn; noma’lum — null);
 * - eski Organizations.products[] qatorlarini kolleksiyaga ko‘chirish xaritasi.
 */
import { formatNumber } from './format'
import type { Locale } from './i18n'

export const PRODUCT_TYPES = [
  { value: 'deposit', label: 'Omonat (depozit)' },
  { value: 'loan', label: 'Kredit' },
  { value: 'mortgage', label: 'Ipoteka' },
  { value: 'card', label: 'Karta' },
  { value: 'account', label: 'Hisob' },
  { value: 'transfer', label: 'Pul o‘tkazmasi' },
  { value: 'payment', label: 'To‘lov xizmati' },
  { value: 'bnpl', label: 'Nasiya (BNPL)' },
  { value: 'islamic', label: 'Islomiy moliya mahsuloti' },
  { value: 'other', label: 'Boshqa' },
] as const
export type ProductType = (typeof PRODUCT_TYPES)[number]['value']

export const TERM_CURRENCIES = ['UZS', 'USD', 'EUR', 'RUB', 'GBP', 'CNY', 'KZT'] as const

/** Eskirganlik chegarasi (PLAN.md 11, Comparison: “eskirganlik ogohlantirishi”). */
export const STALE_AFTER_DAYS = 90

export type TermRow = {
  id?: string | null
  label?: string | null
  value?: number | null
  valueText?: string | null
  unit?: string | null
  currency?: string | null
  effectiveFrom?: string | null
  effectiveTo?: string | null
  verifiedAt?: string | null
  sourceRef?: unknown
}

/** Sana → Toshkent kalendar kuni (YYYY-MM-DD). Noto‘g‘ri qiymatda null. */
export function tashkentDay(value: string | Date | null | undefined): string | null {
  if (!value) return null
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

/**
 * Joriy shart: effectiveFrom ≤ bugun va (effectiveTo yo‘q yoki effectiveTo ≥ bugun — tugash kuni ham kiradi).
 * Bir nomdagi bir nechta joriy qator bo‘lsa (ustma-ust), eng kech boshlangani joriy, qolgani tarixga.
 * Kelajakda boshlanadigan qatorlar na joriy, na tarix — `upcoming`.
 * Joriy qatorlar kiritilgan tartibda; tarix — eng yangisi birinchi.
 */
export function selectTerms<T extends TermRow>(terms: readonly T[] | null | undefined, today: string): { current: T[]; history: T[]; upcoming: T[] } {
  const current: T[] = []
  const history: T[] = []
  const upcoming: T[] = []
  for (const t of terms ?? []) {
    const from = tashkentDay(t.effectiveFrom)
    const to = tashkentDay(t.effectiveTo)
    if (!from) continue
    if (from > today) upcoming.push(t)
    else if (to && to < today) history.push(t)
    else current.push(t)
  }
  // Ustma-ust: bir nomli joriy qatorlardan faqat eng kech boshlangani qoladi.
  const latest = new Map<string, T>()
  for (const t of current) {
    const key = (t.label ?? '').trim().toLowerCase()
    const prev = latest.get(key)
    if (!prev || tashkentDay(t.effectiveFrom)! > tashkentDay(prev.effectiveFrom)!) latest.set(key, t)
  }
  const kept = current.filter((t) => latest.get((t.label ?? '').trim().toLowerCase()) === t)
  history.push(...current.filter((t) => !kept.includes(t)))
  history.sort((a, b) => (tashkentDay(b.effectiveFrom)! < tashkentDay(a.effectiveFrom)! ? -1 : tashkentDay(b.effectiveFrom)! > tashkentDay(a.effectiveFrom)! ? 1 : 0))
  return { current: kept, history, upcoming }
}

/** Joriy shartlar sanasi: joriy qatorlarning eng kech boshlanish sanasi (V26 “Shartlar sanasi”). */
export function termsDate(current: readonly TermRow[]): string | null {
  const days = current.map((t) => t.effectiveFrom).filter((d): d is string => !!d && !!tashkentDay(d))
  if (!days.length) return null
  return days.reduce((a, b) => (tashkentDay(b)! > tashkentDay(a)! ? b : a))
}

/** Eng eski tekshiruv sanasi va u 90 kundan eskimi (tekshiruv sanasi yo‘q bo‘lsa null). */
export function verification(current: readonly TermRow[], today: string): { verifiedAt: string; stale: boolean } | null {
  const days = current.map((t) => t.verifiedAt).filter((d): d is string => !!d && !!tashkentDay(d))
  if (!days.length) return null
  const oldest = days.reduce((a, b) => (tashkentDay(b)! < tashkentDay(a)! ? b : a))
  const age = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${tashkentDay(oldest)}T00:00:00Z`)) / 86_400_000
  return { verifiedAt: oldest, stale: age > STALE_AFTER_DAYS }
}

/** Shart qiymati matni: “24 %”, “5 000 000 UZS”, matnli izoh bilan; hech narsa bo‘lmasa null (sahifada “ma’lumot yo‘q”). */
export function formatTermValue(t: TermRow, locale: Locale): string | null {
  const text = t.valueText?.trim() || null
  if (typeof t.value !== 'number' || !Number.isFinite(t.value)) return text
  const digits = Number.isInteger(t.value) ? 0 : Math.min(4, String(t.value).split('.')[1]?.length ?? 2)
  const unit = t.unit?.trim() || null
  const num = formatNumber(t.value, locale, digits) + (unit === '%' ? '%' : '')
  const main = [num, t.currency || null, unit && unit !== '%' ? unit : null].filter(Boolean).join(' ')
  return text ? `${main} · ${text}` : main
}

// ---------------------------------------------------------------------------
// Ko‘chirish: Organizations.products[] → financial-products

type L<T> = Partial<Record<Locale, T | null>>
export type LegacyOrg = {
  id: number
  slug: string
  products?: Array<{ id?: string | null; name?: L<string> | string | null; category?: L<string> | string | null; description?: L<string> | string | null; article?: unknown; url?: string | null }> | null
}
export type MigratedProduct = {
  legacyRef: string
  slug: string
  provider: number
  productType: ProductType
  officialUrl: string | null
  article: number | null
  /** Til bo‘yicha lokalizatsiya qilingan maydonlar (bo‘sh tillar kiritilmaydi). */
  localized: Partial<Record<Locale, { name: string; categoryLabel: string | null; description: string | null }>>
}

const LOCALES: Locale[] = ['uz', 'ru', 'en']
const asL = <T,>(v: L<T> | T | null | undefined): L<T> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as L<T>) : { uz: (v as T) ?? null })
const idOf = (v: unknown): number | null => (typeof v === 'number' ? v : v && typeof v === 'object' && typeof (v as { id?: unknown }).id === 'number' ? (v as { id: number }).id : null)

const CYR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh',
  ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
}

/** ASCII slug (o‘zbek lotin apostroflari va kirill harflari bilan). */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[‘’ʻʼ'`]/g, '')
    .replace(/[а-яёўқғҳ]/g, (c) => CYR[c] ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
}

/** Band bo‘lmagan slug: base, base-2, base-3… (taken to‘ldiriladi). */
export function uniqueSlug(base: string, taken: Set<string>): string {
  const root = base || 'mahsulot'
  let slug = root
  for (let i = 2; taken.has(slug); i++) slug = `${root}-${i}`
  taken.add(slug)
  return slug
}

/**
 * Tashkilotning eski mahsulot qatorlari (locale: 'all') → yangi kolleksiya yozuvlari.
 * Nomi birorta tilda ham bo‘lmagan qator o‘tkazib yuboriladi; turi noma’lum — 'other' (taxmin qilinmaydi).
 * `done` — avval ko‘chirilgan legacyRef’lar (takror ko‘chirilmaydi), `taken` — band sluglar.
 */
export function mapLegacyProducts(org: LegacyOrg, taken: Set<string>, done: Set<string> = new Set()): MigratedProduct[] {
  const out: MigratedProduct[] = []
  ;(org.products ?? []).forEach((row, i) => {
    const legacyRef = `${org.id}:${row.id ?? i}`
    if (done.has(legacyRef)) return
    const names = asL<string>(row.name)
    const categories = asL<string>(row.category)
    const descriptions = asL<string>(row.description)
    const localized: MigratedProduct['localized'] = {}
    for (const l of LOCALES) {
      const name = names[l]?.trim()
      if (name) localized[l] = { name, categoryLabel: categories[l]?.trim() || null, description: descriptions[l]?.trim() || null }
    }
    const first = LOCALES.map((l) => localized[l]?.name).find(Boolean)
    if (!first) return
    out.push({
      legacyRef,
      slug: uniqueSlug(slugify(`${org.slug}-${first}`), taken),
      provider: org.id,
      productType: 'other',
      officialUrl: row.url?.trim() || null,
      article: idOf(row.article),
      localized,
    })
  })
  return out
}
