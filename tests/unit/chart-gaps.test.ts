import { describe, expect, it } from 'vitest'

import { chartInner, chartNumber } from '../../src/lib/chart'
import { chartInner as legacyInner } from './_chart_old'

const d = { name: 'Aktivlar', unit: 'mlrd so‘m', years: ['2023', '2024', '2025', '2026'] }

describe('chart gaps', () => {
  it('is byte-identical to the V26 port when no value is missing', () => {
    const series = [
      { name: 'A', color: '#0274B6', values: [10, 12.5, 14, 18] },
      { name: 'B', color: '#F2A900', values: [8, 9, 11, 13] },
    ]
    expect(chartInner(d, series, d.years)).toBe(legacyInner(d, series, d.years))
  })
  it('breaks the line and skips the point for unknown values (no NaN)', () => {
    const out = chartInner(d, [{ name: 'A', color: '#0274B6', values: [10, NaN, 14, 18] }], d.years)
    expect(out).not.toMatch(/NaN/)
    expect(out.match(/<polyline/g)).toHaveLength(2)
    expect(out.match(/<circle/g)).toHaveLength(3)
  })
  it('formats unknown table values as a dash', () => {
    expect(chartNumber(NaN)).toBe('—')
    expect(chartNumber(1234.5)).toBe('1,234.5')
  })
})
