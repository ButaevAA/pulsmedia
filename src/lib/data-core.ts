import type { ChartSeries } from './chart'
import type { Locale } from './i18n'

/** Puls Data: tur, tanlov, CSV (sof funksiyalar; server va testlar uchun). */
export const LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/'
export const LICENSE_NAME = 'CC BY 4.0'

export type DataSeries = ChartSeries & { slug: string }
export type DataSet = {
  id: number
  slug: string
  name: string
  description: string
  unit: string
  currency: string | null
  periodType: 'year' | 'quarter' | 'month'
  standard: string
  years: string[]
  series: DataSeries[]
  method: string
  isSample: boolean
  doc: { title: string; date: string | null; status: string; url: string | null } | null
  articleIds: number[]
  updatedAt: string
  seoTitle: string | null
  seoDescription: string | null
}

export type DataQuery = { entities?: string[] | null; from?: string | null; to?: string | null; compare?: string | null }
export type DataError = 'noEntities' | 'badRange' | 'badCompare'
export type DataSelection = { series: DataSeries[]; from: string; to: string; years: string[]; compare: string; error: DataError | null }

/** V26 dataSelection(): tanlangan tashkilotlar, davr va taqqoslash mosligi. */
export function selectData(ds: DataSet, all: DataSet[], q: DataQuery = {}): DataSelection {
  const request = q.entities ?? ds.series.map((s) => s.slug)
  const series = ds.series.filter((s) => request.includes(s.slug))
  const from = q.from && ds.years.includes(q.from) ? q.from : (ds.years[0] ?? '')
  const to = q.to && ds.years.includes(q.to) ? q.to : (ds.years.at(-1) ?? '')
  const compare = q.compare && q.compare !== ds.slug ? q.compare : ''
  const other = compare ? all.find((x) => x.slug === compare) : undefined
  const years = ds.years.filter((y) => y >= from && y <= to)
  let error: DataError | null = null
  if (!series.length) error = 'noEntities'
  if (from > to || !years.length) error = 'badRange'
  if (other && (other.unit !== ds.unit || other.currency !== ds.currency || other.periodType !== ds.periodType || other.standard !== ds.standard)) error = 'badCompare'
  return { series, from, to, years: error ? [] : years, compare: other ? compare : '', error }
}

const cell = (v: unknown) => '"' + String(v).replace(/"/g, '""') + '"'

export type CsvLabels = {
  dataset: string
  unit: string
  currency: string
  notApplicable: string
  method: string
  source: string
  period: string
  organization: string
  license: string
  note: string
  sampleNote: string
  url: string
}

/** V26 exportDataset() qatorlari + litsenziya va manzil (UTF-8 BOM, CRLF). */
export function datasetCsv(ds: DataSet, sel: DataSelection, l: CsvLabels, pageUrl: string): string {
  const rows: unknown[][] = [
    ['Puls Data'],
    [l.dataset, ds.name],
    [l.unit, ds.unit],
    [l.currency, ds.currency || l.notApplicable],
    [l.method, ds.standard],
    ...(ds.method ? [[l.note, ds.method]] : []),
    ...(ds.doc ? [[l.source, ds.doc.title]] : []),
    [l.period, sel.from + '–' + sel.to],
    [l.license, LICENSE_NAME + ' · ' + LICENSE_URL],
    [l.url, pageUrl],
    ...(ds.isSample ? [[l.sampleNote]] : []),
    [l.organization, ...sel.years],
    ...sel.series.map((s) => [s.name, ...sel.years.map((y) => s.values[ds.years.indexOf(y)])]),
  ]
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}

/** CSV fayl manzili: /{til}/data/{slug}/{slug}.csv (tanlov bo‘lsa — so‘rov parametrlari bilan). */
export function csvHref(locale: Locale, ds: DataSet, sel?: DataSelection): string {
  const base = `/${locale}/data/${encodeURIComponent(ds.slug)}/${encodeURIComponent(ds.slug)}.csv`
  if (!sel || sel.error) return base
  const full = sel.series.length === ds.series.length && sel.from === ds.years[0] && sel.to === ds.years.at(-1)
  if (full) return base
  const q = new URLSearchParams({ entities: sel.series.map((s) => s.slug).join(','), from: sel.from, to: sel.to })
  return `${base}?${q}`
}

export const csvFilename = (ds: DataSet, sel: DataSelection) => `Puls_Data_${ds.slug}_${sel.from}_${sel.to}.csv`

