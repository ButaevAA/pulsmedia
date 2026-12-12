/**
 * Puls Data v2 (PLAN.md 12.3 PR 10, addendum 6): CSV importni tahlil qilish, tekshirish, farq (diff)
 * va hisoblanadigan ko‘rsatkichlar. Sof funksiyalar — server endpoint’i va unit testlar uchun.
 */

export type ImportRow = {
  line: number
  organization: string
  period: string
  /** Noma’lum qiymat — null (hech qachon 0 emas). */
  value: number | null
  sourceUrl: string | null
  locator: string | null
}

export type ObservationKey = string
export const obsKey = (organization: string, period: string): ObservationKey => `${organization}\u0000${period}`

/** Joriy versiyadagi kuzatuv (taqqoslash uchun): tashkilot slug’i bo‘yicha. */
export type ObservationLike = { organization: string; period: string; value: number | null; sourceUrl?: string | null; locator?: string | null }

export type ImportIssueCode =
  | 'emptyFile'
  | 'missingColumn'
  | 'unknownOrganization'
  | 'unknownPeriod'
  | 'nonNumericValue'
  | 'duplicateRow'
  | 'noChanges'

export type ImportIssue = { line: number; code: ImportIssueCode; message: string; value?: string }

export type DiffSummary = { added: number; changed: number; removed: number; unchanged: number }

export type ImportReport = {
  ok: boolean
  rowCount: number
  errors: ImportIssue[]
  /** Joriy versiya bilan bir xil qatorlar (xato emas, ma’lumot uchun). */
  unchanged: number[]
  diff: DiffSummary
}

export const REQUIRED_COLUMNS = ['organization', 'period', 'value'] as const
export const OPTIONAL_COLUMNS = ['source_url', 'locator'] as const

const MESSAGES: Record<ImportIssueCode, string> = {
  emptyFile: 'Fayl bo‘sh yoki faqat sarlavhadan iborat.',
  missingColumn: 'Majburiy ustun yo‘q',
  unknownOrganization: 'Noma’lum tashkilot (slug)',
  unknownPeriod: 'To‘plamda bunday davr yo‘q',
  nonNumericValue: 'Qiymat son emas (bo‘sh qoldirilsa — noma’lum)',
  duplicateRow: 'Faylda (tashkilot, davr) juftligi takrorlangan',
  noChanges: 'Fayl joriy versiya bilan bir xil — yangi versiya kerak emas.',
}

/** RFC 4180 CSV: qo‘shtirnoq, ichki "" , CRLF/LF, UTF-8 BOM. Ajratkich — vergul (yoki birinchi qatorda vergul bo‘lmasa nuqta-vergul). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const firstLine = src.split(/\r?\n/, 1)[0] ?? ''
  const sep = !firstLine.includes(',') && firstLine.includes(';') ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
      continue
    }
    if (c === '"') quoted = true
    else if (c === sep) {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ''))
}

/**
 * Son: bo‘sh → null; bo‘shliq/NBSP ming ajratkichlari olib tashlanadi; o‘nlik vergul ham qabul qilinadi (agar nuqta bo‘lmasa).
 * Son bo‘lmasa — undefined.
 */
export function parseNumber(raw: string): number | null | undefined {
  const s = raw.replace(/[\s  ]/g, '')
  if (s === '') return null
  const norm = s.includes('.') ? s.replace(/,/g, '') : s.replace(',', '.')
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(norm)) return undefined
  const n = Number(norm)
  return Number.isFinite(n) ? n : undefined
}

export const normalizeSourceUrl = (u: string | null | undefined): string | null => {
  const s = (u ?? '').trim().replace(/\/+$/, '')
  return s || null
}

/** CSV matnidan qatorlar: sarlavha (ustun nomlari, katta-kichik harf farqsiz) + ma’lumot qatorlari. */
export function parseImport(text: string): { rows: ImportRow[]; errors: ImportIssue[] } {
  const table = parseCsv(text)
  if (table.length < 2) return { rows: [], errors: [{ line: 1, code: 'emptyFile', message: MESSAGES.emptyFile }] }
  const header = table[0].map((h) => h.trim().toLowerCase())
  const errors: ImportIssue[] = []
  for (const col of REQUIRED_COLUMNS) {
    if (!header.includes(col)) errors.push({ line: 1, code: 'missingColumn', message: `${MESSAGES.missingColumn}: ${col}`, value: col })
  }
  if (errors.length) return { rows: [], errors }
  const at = (r: string[], col: string) => {
    const i = header.indexOf(col)
    return i >= 0 ? (r[i] ?? '').trim() : ''
  }
  const rows: ImportRow[] = []
  table.slice(1).forEach((r, i) => {
    const line = i + 2
    const rawValue = at(r, 'value')
    const value = parseNumber(rawValue)
    if (value === undefined) {
      errors.push({ line, code: 'nonNumericValue', message: MESSAGES.nonNumericValue, value: rawValue })
      return
    }
    rows.push({
      line,
      organization: at(r, 'organization'),
      period: at(r, 'period'),
      value,
      sourceUrl: normalizeSourceUrl(at(r, 'source_url')),
      locator: at(r, 'locator') || null,
    })
  })
  return { rows, errors }
}

const sameObservation = (a: ObservationLike, b: ObservationLike) =>
  a.value === b.value && normalizeSourceUrl(a.sourceUrl) === normalizeSourceUrl(b.sourceUrl) && (a.locator || null) === (b.locator || null)

/** Yangi to‘liq versiya (next) va joriy versiya (current) orasidagi farq: qo‘shilgan, o‘zgargan, olib tashlangan, o‘zgarmagan. */
export function diffObservations(current: ObservationLike[], next: ObservationLike[]): DiffSummary {
  const cur = new Map(current.map((o) => [obsKey(o.organization, o.period), o]))
  const seen = new Set<ObservationKey>()
  const d: DiffSummary = { added: 0, changed: 0, removed: 0, unchanged: 0 }
  for (const o of next) {
    const k = obsKey(o.organization, o.period)
    seen.add(k)
    const c = cur.get(k)
    if (!c) d.added++
    else if (sameObservation(c, o)) d.unchanged++
    else d.changed++
  }
  for (const k of cur.keys()) if (!seen.has(k)) d.removed++
  return d
}

export type ImportContext = {
  /** To‘plamdagi tashkilotlar emas — bazadagi barcha tashkilot slug’lari (import yangi tashkilot qo‘shishi mumkin). */
  organizations: Iterable<string>
  periods: string[]
  current: ObservationLike[]
}

/**
 * To‘liq tekshiruv: noma’lum tashkilot/davr, son bo‘lmagan qiymat, takror juftlik; joriy versiya bilan bir xil qatorlar.
 * Xato bo‘lsa ok=false — hech narsa yozilmaydi. Fayl yangi versiyaning to‘liq nusxasi (faylda yo‘q juftlik — olib tashlangan).
 */
export function validateImport(text: string, ctx: ImportContext): { report: ImportReport; rows: ImportRow[] } {
  const parsed = parseImport(text)
  const errors = [...parsed.errors]
  const orgs = new Set(ctx.organizations)
  const periods = new Set(ctx.periods)
  const firstLine = new Map<ObservationKey, number>()
  const cur = new Map(ctx.current.map((o) => [obsKey(o.organization, o.period), o]))
  const unchanged: number[] = []
  for (const r of parsed.rows) {
    if (!orgs.has(r.organization)) errors.push({ line: r.line, code: 'unknownOrganization', message: MESSAGES.unknownOrganization, value: r.organization })
    if (!periods.has(r.period)) errors.push({ line: r.line, code: 'unknownPeriod', message: MESSAGES.unknownPeriod, value: r.period })
    const k = obsKey(r.organization, r.period)
    const prev = firstLine.get(k)
    if (prev) errors.push({ line: r.line, code: 'duplicateRow', message: `${MESSAGES.duplicateRow} (${prev}-qator)`, value: `${r.organization}, ${r.period}` })
    else firstLine.set(k, r.line)
    const c = cur.get(k)
    if (c && sameObservation(c, r)) unchanged.push(r.line)
  }
  const diff = diffObservations(ctx.current, parsed.rows)
  if (!errors.length && parsed.rows.length && ctx.current.length && !diff.added && !diff.changed && !diff.removed) {
    errors.push({ line: 0, code: 'noChanges', message: MESSAGES.noChanges })
  }
  errors.sort((a, b) => a.line - b.line)
  return { report: { ok: errors.length === 0, rowCount: parsed.rows.length, errors, unchanged, diff }, rows: parsed.rows }
}

// ——— Hisoblanadigan ko‘rsatkichlar (o‘qish paytida) ———

export type DerivedKind = 'yoy' | 'share' | 'pp-change'
export type PeriodType = 'year' | 'quarter' | 'month'

/** Yillik o‘zgarish uchun bir yil oldingi davrgacha bo‘lgan qadam: yillik 1, choraklik 4, oylik 12. */
export const YOY_LAG: Record<PeriodType, number> = { year: 1, quarter: 4, month: 12 }

export const isPercentUnit = (unit: string | null | undefined) => /%|foiz|процент|percent/i.test(unit ?? '')

const num = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

/**
 * Formulalar (admin tavsifida ham yozilgan). Bitta to‘plam ichida — birlik va davr turi bir xil; turli birlik/davr aralashmaydi.
 * - yoy: (x[t] / x[t−lag] − 1) × 100, %; lag — YOY_LAG[periodType]; asos 0 yoki noma’lum bo‘lsa null.
 * - share: x[org, t] / Σ x[barcha tashkilotlar, t] × 100, %; birorta qiymat noma’lum bo‘lsa null (yig‘indi to‘liq emas).
 * - pp-change: x[t] − x[t−1], foiz punkti; faqat birligi foiz bo‘lgan to‘plamlarda, aks holda null.
 * Natija har davr uchun: number | null.
 */
export function computeDerived(
  kind: DerivedKind,
  input: { periodType: PeriodType; unit: string; values: (number | null)[]; all?: (number | null)[][] },
): (number | null)[] {
  const { values } = input
  if (kind === 'yoy') {
    const lag = YOY_LAG[input.periodType]
    return values.map((v, i) => {
      const base = values[i - lag]
      return i >= lag && num(v) && num(base) && base !== 0 ? (v / base - 1) * 100 : null
    })
  }
  if (kind === 'share') {
    const all = input.all ?? [values]
    return values.map((v, i) => {
      const col = all.map((s) => s[i])
      if (!num(v) || !col.every(num)) return null
      const sum = (col as number[]).reduce((a, b) => a + b, 0)
      return sum !== 0 ? (v / sum) * 100 : null
    })
  }
  if (!isPercentUnit(input.unit)) return values.map(() => null)
  return values.map((v, i) => (i >= 1 && num(v) && num(values[i - 1]) ? v - (values[i - 1] as number) : null))
}

export const DERIVED_UNIT: Record<DerivedKind, string> = { yoy: '%', share: '%', 'pp-change': 'f.p.' }
