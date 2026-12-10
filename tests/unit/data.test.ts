import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { chartInner, chartLabel } from '../../src/lib/chart'
import { csvHref, datasetCsv, selectData, type DataSet } from '../../src/lib/data-core'

const fixture = JSON.parse(readFileSync(new URL('../fixtures/v26-data.json', import.meta.url), 'utf8'))
const names: Record<string, string> = { 'bank-a': 'Bank A', 'bank-b': 'Bank B', 'payment-c': 'To‘lov C' }

function fromV26(id: string): DataSet {
  const x = fixture.datasets[id]
  return {
    id: 1,
    slug: x.id,
    name: x.name,
    description: x.description,
    unit: x.unit,
    currency: x.currency,
    periodType: 'year',
    standard: x.standard,
    years: x.years,
    series: x.series.map((s: { entity: string; values: number[]; color: string }) => ({ slug: s.entity, name: names[s.entity], color: s.color, values: s.values })),
    method: x.method,
    isSample: true,
    doc: null,
    articleIds: [],
    updatedAt: x.updatedAt,
    seoTitle: null,
    seoDescription: null,
  }
}
const all = Object.keys(fixture.datasets).map(fromV26)

describe('Puls Data grafigi (V26 chartSVG)', () => {
  it('bank-index: bosh sahifadagi V26 SVG bilan aynan bir xil', () => {
    const ds = fromV26('bank-index')
    const expected = readFileSync(new URL('./fixtures/v26-bank-index-chart.svg.txt', import.meta.url), 'utf8')
    expect(chartInner(ds, ds.series, ds.years)).toBe(expected)
    expect(chartLabel(ds)).toBe('Banklar o‘sish indeksi · indeks · 2023 = 100')
  })
  it('bo‘sh tanlovda grafik chizilmaydi', () => {
    const ds = fromV26('bank-assets')
    expect(chartInner(ds, [], ds.years)).toBe('')
  })
})

describe('Puls Data tanlovi (V26 dataSelection)', () => {
  const ds = fromV26('bank-assets')
  it('standart: barcha tashkilotlar va to‘liq davr', () => {
    const s = selectData(ds, all)
    expect(s.series.map((x) => x.slug)).toEqual(['bank-a', 'bank-b'])
    expect([s.from, s.to, s.error]).toEqual(['2023', '2026', null])
  })
  it('xatolar: tashkilot yo‘q, teskari davr, mos kelmaydigan taqqoslash', () => {
    expect(selectData(ds, all, { entities: [] }).error).toBe('noEntities')
    expect(selectData(ds, all, { from: '2026', to: '2024' }).error).toBe('badRange')
    expect(selectData(ds, all, { compare: 'bank-index' }).error).toBe('badCompare')
  })
})

describe('Puls Data CSV', () => {
  const ds = fromV26('bank-assets')
  const labels = { dataset: 'Dataset', unit: 'Birlik', currency: 'Valyuta', notApplicable: '-', method: 'Metodologiya', source: 'Manba', period: 'Davr', organization: 'Tashkilot', license: 'Litsenziya', note: 'Izoh', sampleNote: 'Sun’iy', url: 'Manzil' }
  it('tanlangan qator va davr, CC BY 4.0 litsenziyasi bilan', () => {
    const sel = selectData(ds, all, { entities: ['bank-b'], from: '2024', to: '2025' })
    const csv = datasetCsv(ds, sel, labels, 'https://pulsnotes.uz/uz/data/bank-assets/')
    expect(csv.startsWith('﻿"Puls Data"')).toBe(true)
    expect(csv).toContain('"Litsenziya","CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/"')
    expect(csv).toContain('"Tashkilot","2024","2025"\r\n"Bank B","3450","3900"')
    expect(csv).not.toContain('Bank A')
    expect(csvHref('uz', ds, sel)).toBe('/uz/data/bank-assets/bank-assets.csv?entities=bank-b&from=2024&to=2025')
    expect(csvHref('uz', ds, selectData(ds, all))).toBe('/uz/data/bank-assets/bank-assets.csv')
  })
})
