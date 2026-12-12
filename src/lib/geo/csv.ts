/**
 * GEO benchmark CSV yordamchilari (sof funksiyalar): o‘qish (RFC 4180, qo‘shtirnoq, CRLF, BOM) va
 * eksport (Excel uchun UTF-8 BOM, formula injection’dan himoya).
 */

export const CSV_MAX_BYTES = 5 * 1024 * 1024
export const UTF8_BOM = '﻿'

export type CsvRecord = { line: number; cells: string[] }
export type CsvTable = { header: string[]; records: CsvRecord[]; error?: { line: number; message: string } }

/**
 * CSV matnini qatorlarga ajratadi. `line` — yozuv boshlangan fizik qator raqami (sarlavha = 1).
 * Butunlay bo‘sh qatorlar o‘tkazib yuboriladi. Yopilmagan qo‘shtirnoq — xato.
 */
export function parseCsv(text: string): CsvTable {
  const src = text.startsWith(UTF8_BOM) ? text.slice(1) : text
  const rows: CsvRecord[] = []
  let cells: string[] = []
  let cell = ''
  let inQuotes = false
  let line = 1
  let startLine = 1
  let quoteLine = 1
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i++
        } else inQuotes = false
      } else {
        if (ch === '\n') line++
        cell += ch
      }
      continue
    }
    if (ch === '"' && cell === '') {
      inQuotes = true
      quoteLine = line
    } else if (ch === ',') {
      cells.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      cells.push(cell)
      rows.push({ line: startLine, cells })
      cells = []
      cell = ''
      line++
      startLine = line
    } else cell += ch
  }
  if (inQuotes) return { header: [], records: [], error: { line: quoteLine, message: 'Qo‘shtirnoq yopilmagan' } }
  if (cell !== '' || cells.length) {
    cells.push(cell)
    rows.push({ line: startLine, cells })
  }
  const nonEmpty = rows.filter((r) => r.cells.some((c) => c.trim() !== ''))
  const [head, ...records] = nonEmpty
  return { header: (head?.cells ?? []).map((h) => h.trim()), records }
}

/** Sarlavha bo‘yicha qator obyekti (ustun nomi katta-kichik harfga sezgir emas). */
export function recordObject(header: string[], cells: string[]): Record<string, string> {
  const out: Record<string, string> = {}
  header.forEach((h, i) => {
    out[h.toLowerCase()] = (cells[i] ?? '').trim()
  })
  return out
}

/** `;` bilan ajratilgan ro‘yxat (bo‘sh elementlarsiz). */
export const splitList = (v: string | undefined): string[] =>
  (v ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)

/**
 * Eksport katagi: = + - @ (va tab/CR) bilan boshlangan matn oldiga `'` (Excel formula injection);
 * vergul, qo‘shtirnoq, yangi qator yoki chetdagi bo‘shliq bo‘lsa — qo‘shtirnoq ichida.
 */
export function csvCell(v: unknown): string {
  if (v == null) return ''
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : ''
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  let s = v instanceof Date ? v.toISOString() : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  if (/[",\r\n]/.test(s) || /^\s|\s$/.test(s)) s = `"${s.replace(/"/g, '""')}"`
  return s
}

/** To‘liq CSV fayl: BOM + sarlavha + qatorlar, CRLF bilan. */
export function toCsv(header: string[], rows: unknown[][]): string {
  return UTF8_BOM + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
