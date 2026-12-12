import { describe, expect, it } from 'vitest'

import { datasetCsv, isPublicLicense, jsonHref, seriesFromObservations, selectData, type CsvLabels, type DataSet } from '@/lib/data-core'
import { computeDerived, diffObservations, parseCsv, parseImport, parseNumber, validateImport, type ObservationLike } from '@/lib/dataset-import'

const ctx = (current: ObservationLike[] = []) => ({ organizations: ['bank-a', 'bank-b'], periods: ['2023', '2024', '2025'], current })
const cur: ObservationLike[] = [
  { organization: 'bank-a', period: '2023', value: 10 },
  { organization: 'bank-a', period: '2024', value: 12 },
  { organization: 'bank-b', period: '2023', value: 5 },
]

describe('parseCsv / parseNumber', () => {
  it('handles BOM, quotes, CRLF, empty lines', () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n\r\n1,2')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['1', '2'],
    ])
  })
  it('accepts semicolon separator', () => {
    expect(parseCsv('organization;period;value\nbank-a;2023;1,5')).toEqual([
      ['organization', 'period', 'value'],
      ['bank-a', '2023', '1,5'],
    ])
  })
  it('parses numbers; empty → null; junk → undefined', () => {
    expect(parseNumber('1 234.5')).toBe(1234.5)
    expect(parseNumber('1,5')).toBe(1.5)
    expect(parseNumber('1,234.5')).toBe(1234.5)
    expect(parseNumber('-3e2')).toBe(-300)
    expect(parseNumber('')).toBeNull()
    expect(parseNumber('  ')).toBeNull()
    expect(parseNumber('n/a')).toBeUndefined()
    expect(parseNumber('12abc')).toBeUndefined()
    expect(parseNumber('0')).toBe(0)
  })
})

describe('parseImport', () => {
  it('reads columns in any order, optional columns, unknown value as null', () => {
    const { rows, errors } = parseImport('value,Period,organization,locator,source_url\n10,2023,bank-a,p. 3,https://cbu.uz/x/\n,2024,bank-a,,')
    expect(errors).toEqual([])
    expect(rows).toEqual([
      { line: 2, organization: 'bank-a', period: '2023', value: 10, sourceUrl: 'https://cbu.uz/x', locator: 'p. 3' },
      { line: 3, organization: 'bank-a', period: '2024', value: null, sourceUrl: null, locator: null },
    ])
  })
  it('reports missing columns and empty files', () => {
    expect(parseImport('organization,value\nbank-a,1').errors.map((e) => e.code)).toEqual(['missingColumn'])
    expect(parseImport('organization,period,value\n').errors.map((e) => e.code)).toEqual(['emptyFile'])
  })
})

describe('validateImport', () => {
  it('accepts a good file and computes the diff', () => {
    const { report, rows } = validateImport('organization,period,value\nbank-a,2023,10\nbank-a,2024,13\nbank-b,2025,7', ctx(cur))
    expect(report.ok).toBe(true)
    expect(rows).toHaveLength(3)
    expect(report.unchanged).toEqual([2])
    expect(report.diff).toEqual({ added: 1, changed: 1, removed: 1, unchanged: 1 })
  })
  it('reports unknown organization, unknown period, non-numeric and duplicate rows with line numbers', () => {
    const { report } = validateImport('organization,period,value\nbank-x,2023,1\nbank-a,1999,2\nbank-a,2023,abc\nbank-b,2024,3\nbank-b,2024,4', ctx())
    expect(report.ok).toBe(false)
    expect(report.errors.map((e) => [e.line, e.code])).toEqual([
      [2, 'unknownOrganization'],
      [3, 'unknownPeriod'],
      [4, 'nonNumericValue'],
      [6, 'duplicateRow'],
    ])
  })
  it('a file identical to the current version is rejected as no change', () => {
    const { report } = validateImport('organization,period,value\nbank-a,2023,10\nbank-a,2024,12\nbank-b,2023,5', ctx(cur))
    expect(report.ok).toBe(false)
    expect(report.unchanged).toEqual([2, 3, 4])
    expect(report.errors.map((e) => e.code)).toEqual(['noChanges'])
  })
  it('first import (no current version) counts everything as added', () => {
    const { report } = validateImport('organization,period,value\nbank-a,2023,\nbank-b,2023,0', ctx())
    expect(report.ok).toBe(true)
    expect(report.diff).toEqual({ added: 2, changed: 0, removed: 0, unchanged: 0 })
  })
})

describe('diffObservations', () => {
  it('null vs 0 is a change; source/locator changes count', () => {
    expect(diffObservations([{ organization: 'a', period: '1', value: null }], [{ organization: 'a', period: '1', value: 0 }])).toMatchObject({ changed: 1 })
    expect(
      diffObservations([{ organization: 'a', period: '1', value: 1, sourceUrl: 'https://x.uz/' }], [{ organization: 'a', period: '1', value: 1, sourceUrl: 'https://x.uz' }]),
    ).toMatchObject({ unchanged: 1 })
    expect(diffObservations([{ organization: 'a', period: '1', value: 1, locator: 'p.1' }], [{ organization: 'a', period: '1', value: 1, locator: 'p.2' }])).toMatchObject({
      changed: 1,
    })
  })
})

describe('computeDerived', () => {
  it('yoy: annual lag 1, quarterly lag 4; zero/unknown base → null', () => {
    expect(computeDerived('yoy', { periodType: 'year', unit: 'mlrd', values: [100, 110, null, 121] })).toEqual([null, expect.closeTo(10, 9), null, null])
    expect(computeDerived('yoy', { periodType: 'year', unit: 'mlrd', values: [0, 5] })).toEqual([null, null])
    const q = computeDerived('yoy', { periodType: 'quarter', unit: 'x', values: [10, 11, 12, 13, 20, 22] })
    expect(q.slice(0, 4)).toEqual([null, null, null, null])
    expect(q[4]).toBeCloseTo(100)
    expect(q[5]).toBeCloseTo(100)
  })
  it('share: of the period total; unknown in the column → null', () => {
    const all = [
      [30, 10],
      [70, null],
    ]
    expect(computeDerived('share', { periodType: 'year', unit: 'x', values: all[0], all })).toEqual([30, null])
  })
  it('pp-change: only for percent units', () => {
    expect(computeDerived('pp-change', { periodType: 'year', unit: '%', values: [10, 12.5, null] })).toEqual([null, 2.5, null])
    expect(computeDerived('pp-change', { periodType: 'year', unit: 'mlrd so‘m', values: [10, 12] })).toEqual([null, null])
  })
})

describe('read path helpers', () => {
  it('seriesFromObservations keeps period order and legacy colors; gaps → NaN, never 0', () => {
    const s = seriesFromObservations(
      ['2023', '2024', '2025'],
      [
        { organization: 2, color: '#222' },
        { organization: 1, color: '#111' },
      ],
      [
        { organization: 1, period: '2025', value: 3 },
        { organization: 1, period: '2023', value: 1 },
        { organization: 2, period: '2024', value: null },
        { organization: 9, period: '2023', value: 7 },
      ],
    )
    expect(s.map((x) => [x.organization, x.color])).toEqual([
      [2, '#222'],
      [1, '#111'],
      [9, '#0274B6'],
    ])
    expect(s[1].values[0]).toBe(1)
    expect(s[1].values[1]).toBeNaN()
    expect(s[1].values[2]).toBe(3)
    expect(s[0].values.every(Number.isNaN)).toBe(true)
  })
  it('licenses: only cc-by-4.0 (or unset) is public', () => {
    expect(isPublicLicense('cc-by-4.0')).toBe(true)
    expect(isPublicLicense(undefined)).toBe(true)
    expect(isPublicLicense('restricted')).toBe(false)
    expect(isPublicLicense('internal')).toBe(false)
  })
  it('CSV writes unknown values as empty cells and jsonHref points next to the CSV', () => {
    const ds: DataSet = {
      id: 1,
      slug: 'x',
      name: 'X',
      description: '',
      unit: 'u',
      currency: null,
      periodType: 'year',
      standard: 's',
      years: ['2023', '2024'],
      series: [{ slug: 'a', name: 'A', color: '#000', values: [1, NaN] }],
      method: '',
      isSample: false,
      doc: null,
      articleIds: [],
      updatedAt: '2026-01-01',
      seoTitle: null,
      seoDescription: null,
    }
    const l = Object.fromEntries(['dataset', 'unit', 'currency', 'notApplicable', 'method', 'source', 'period', 'organization', 'license', 'note', 'sampleNote', 'url'].map((k) => [k, k])) as CsvLabels
    const csv = datasetCsv(ds, selectData(ds, [ds]), l, 'https://p/uz/data/x/')
    expect(csv).toContain('"A","1",""\r\n')
    expect(csv).not.toContain('NaN')
    expect(jsonHref('uz', ds)).toBe('/uz/data/x/x.json')
  })
})
