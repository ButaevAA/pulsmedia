/**
 * Hujjatlar va regulyatsiya (PLAN.md 11 “MB qarorlari va qonunlar tushuntirishi”, 12.3 PR 9, addendum 5 “Regulation”).
 *
 * Sof modul (payload/next importisiz): kolleksiya, migratsiya, sahifa va JSON-LD shu yerdagi qoidalarni ishlatadi,
 * vitest ularni to‘g‘ridan-to‘g‘ri sinaydi.
 */
import type { Locale } from './i18n'
import { slugify } from './slugify'

export const DOC_TYPES = ['law', 'decree', 'resolution', 'regulation', 'instruction', 'letter', 'report', 'internal', 'other'] as const
export type DocType = (typeof DOC_TYPES)[number]

export const DOC_STATUSES = ['draft-project', 'adopted', 'in-force', 'amended', 'repealed', 'unknown'] as const
export type DocStatus = (typeof DOC_STATUSES)[number]

/** schema.org Legislation sifatida belgilanadigan turlar (huquqiy hujjatlar). Qolganlari — DigitalDocument / Report. */
export const LEGAL_ACT_TYPES: readonly DocType[] = ['law', 'decree', 'resolution', 'regulation', 'instruction']
export const isLegalAct = (t: string | null | undefined): boolean => !!t && (LEGAL_ACT_TYPES as readonly string[]).includes(t)

/** Admin va sahifadagi nomlar (uz — admin yorlig‘i ham). */
export const docTypeLabels: Record<DocType, Record<Locale, string>> = {
  law: { uz: 'Qonun', ru: 'Закон', en: 'Law' },
  decree: { uz: 'Farmon', ru: 'Указ', en: 'Decree' },
  resolution: { uz: 'Qaror', ru: 'Постановление', en: 'Resolution' },
  regulation: { uz: 'Nizom', ru: 'Положение', en: 'Regulation' },
  instruction: { uz: 'Yo‘riqnoma', ru: 'Инструкция', en: 'Instruction' },
  letter: { uz: 'Xat', ru: 'Письмо', en: 'Letter' },
  report: { uz: 'Hisobot', ru: 'Отчёт', en: 'Report' },
  internal: { uz: 'Ichki hujjat', ru: 'Внутренний документ', en: 'Internal document' },
  other: { uz: 'Hujjat', ru: 'Документ', en: 'Document' },
}

export const docStatusLabels: Record<DocStatus, Record<Locale, string>> = {
  'draft-project': { uz: 'Loyiha', ru: 'Проект', en: 'Draft' },
  adopted: { uz: 'Qabul qilingan', ru: 'Принят', en: 'Adopted' },
  'in-force': { uz: 'Kuchda', ru: 'Действует', en: 'In force' },
  amended: { uz: 'O‘zgartirilgan', ru: 'С изменениями', en: 'Amended' },
  repealed: { uz: 'Bekor qilingan', ru: 'Утратил силу', en: 'Repealed' },
  unknown: { uz: 'Maqomi noma’lum', ru: 'Статус неизвестен', en: 'Status unknown' },
}

export const docTypeLabel = (t: string | null | undefined, locale: Locale) => docTypeLabels[(t as DocType) ?? 'other']?.[locale] ?? docTypeLabels.other[locale]
export const docStatusLabel = (s: string | null | undefined, locale: Locale) => docStatusLabels[(s as DocStatus) ?? 'unknown']?.[locale] ?? docStatusLabels.unknown[locale]

// ——— Holat → schema.org legislationLegalForce ———

export type LegalForce = 'InForce' | 'NotInForce' | 'PartiallyInForce'

const past = (value: string | null | undefined, now: Date) => {
  if (!value) return null
  const t = new Date(value).getTime()
  return Number.isNaN(t) ? null : t <= now.getTime()
}

/**
 * Hujjat holatidan schema.org `legislationLegalForce`.
 * Bilinmasa `undefined` (taxmin qilinmaydi): `unknown`, yoki “qabul qilingan”, lekin kuchga kirish sanasi kiritilmagan.
 * Amal qilish muddati o‘tgan hujjat — NotInForce.
 */
export function legalForceOf(input: { status?: string | null; effectiveAt?: string | null; expiresAt?: string | null }, now: Date = new Date()): LegalForce | undefined {
  if (past(input.expiresAt, now) === true) return 'NotInForce'
  switch (input.status) {
    case 'in-force':
    case 'amended':
      return 'InForce'
    case 'repealed':
    case 'draft-project':
      return 'NotInForce'
    case 'adopted': {
      const started = past(input.effectiveAt, now)
      return started === null ? undefined : started ? 'InForce' : 'NotInForce'
    }
    default:
      return undefined
  }
}

// ——— Organizations.documents[] → regulations (destruktiv bo‘lmagan migratsiya) ———

export type LegacyDocument = {
  /** Tashkilot hujjat qatorining ID’si (organizations_documents.id). */
  rowId: string
  date?: string | null
  url?: string | null
  /** Tilma-til nom va maqom matni. */
  title: Partial<Record<Locale, string | null>>
  status: Partial<Record<Locale, string | null>>
}

export type LegacyOrg = { id: number; slug: string; type?: string | null }

export type MappedRegulation = {
  legacyKey: string
  slug: string
  docType: DocType
  status: DocStatus
  issuer: number | null
  affectedEntities: number[]
  adoptedAt: string | null
  publishedAt: string | null
  originalUrl: string | null
  title: Partial<Record<Locale, string>>
  statusText: Partial<Record<Locale, string>>
}

const has = (text: string, patterns: RegExp[]) => patterns.some((p) => p.test(text))

/** Nom va maqom matnidan hujjat turi (uz/ru/en kalit so‘zlar). Topilmasa `other`. */
export function inferDocType(text: string): DocType {
  const s = text.toLowerCase()
  if (has(s, [/\bqonun/, /закон/, /\blaw\b/])) return 'law'
  if (has(s, [/farmon/, /(^|[^а-яё])указ/, /\bdecree/])) return 'decree'
  if (has(s, [/\bqaror/, /постановлен/, /\bresolution/])) return 'resolution'
  if (has(s, [/\bnizom/, /reglament/, /положени/, /регламент/, /\bregulation\b/])) return 'regulation'
  if (has(s, [/yo[‘’'`ʻ]?riqnoma/, /инструкци/, /\binstruction/])) return 'instruction'
  if (has(s, [/\bxat\b/, /\bxati\b/, /письм/, /\bletter\b/])) return 'letter'
  if (has(s, [/hisobot/, /отч[её]т/, /\breport\b/])) return 'report'
  if (has(s, [/\bichki\b/, /внутренн/, /\binternal\b/])) return 'internal'
  return 'other'
}

/** Maqom matnidan holat. Topilmasa `unknown` (taxmin qilinmaydi). */
export function inferStatus(text: string): DocStatus {
  const s = text.toLowerCase()
  if (has(s, [/loyiha/, /проект/, /\bdraft/])) return 'draft-project'
  if (has(s, [/bekor qilin/, /kuchini yo[‘’'`ʻ]?qot/, /утратил/, /отмен[её]н/, /\brepealed/])) return 'repealed'
  if (has(s, [/o[‘’'`ʻ]?zgartiril/, /с изменени/, /\bamended/])) return 'amended'
  if (has(s, [/kuchga kirgan/, /\bamalda/, /\bkuchda/, /действу/, /вступил/, /in force/])) return 'in-force'
  if (has(s, [/qabul qilingan/, /принят/, /\badopted/])) return 'adopted'
  return 'unknown'
}

const clean = (rec: Partial<Record<Locale, string | null>>) =>
  Object.fromEntries(Object.entries(rec).filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [k, (v as string).trim()])) as Partial<Record<Locale, string>>

/** Yagona ASCII slug: band bo‘lsa `-2`, `-3`… qo‘shiladi. `taken` yangilanadi. */
export function uniqueSlug(base: string, taken: Set<string>): string {
  const root = base || 'hujjat'
  let slug = root
  for (let i = 2; taken.has(slug); i++) slug = `${root}-${i}`
  taken.add(slug)
  return slug
}

/**
 * Eski tashkilot hujjat qatori → regulations yozuvi.
 * - Huquqiy hujjat (qonun, qaror…) regulyator bo‘lmagan tashkilot sahifasida turgan bo‘lsa — tashkilot unga “tegishli”
 *   (affectedEntities), chiqargan organ noma’lum (null). Aks holda (hisobot, ichki hujjat, regulyator hujjati) — chiqargan tashkilot.
 * - Sana: huquqiy hujjatda qabul qilingan sana, boshqasida e’lon qilingan sana. Nom, maqom matni va havola saqlanadi.
 */
export function mapLegacyDocument(doc: LegacyDocument, org: LegacyOrg, taken: Set<string>): MappedRegulation | null {
  const title = clean(doc.title)
  const statusText = clean(doc.status)
  const anyTitle = title.uz ?? title.ru ?? title.en
  if (!anyTitle) return null
  const text = [...Object.values(title), ...Object.values(statusText)].join(' · ')
  const docType = inferDocType(text)
  const legal = isLegalAct(docType) || docType === 'letter'
  const issuedByOrg = !legal || org.type === 'regulator'
  const url = doc.url?.trim() || null
  return {
    legacyKey: `organizations:${org.id}:documents:${doc.rowId}`,
    slug: uniqueSlug(slugify(title.uz ?? anyTitle), taken),
    docType,
    status: inferStatus(Object.values(statusText).join(' · ')),
    issuer: issuedByOrg ? org.id : null,
    affectedEntities: issuedByOrg ? [] : [org.id],
    adoptedAt: legal ? (doc.date ?? null) : null,
    publishedAt: legal ? null : (doc.date ?? null),
    originalUrl: url && /^https?:\/\//i.test(url) ? url : null,
    title,
    statusText,
  }
}

/** Sahifa va ro‘yxatlardagi asosiy sana: qabul → e’lon → kuchga kirish. */
export const primaryDate = (r: { adoptedAt?: string | null; publishedAt?: string | null; effectiveAt?: string | null }) => r.adoptedAt || r.publishedAt || r.effectiveAt || null
