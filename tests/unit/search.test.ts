import { describe, expect, it } from 'vitest'

import { norm } from '../../src/lib/search-norm'

describe('qidiruv normallashtirishi (T10)', () => {
  it('o‘ / o\' / oʻ / o’ bir xil', () => {
    expect(norm('To‘lov')).toBe('tolov')
    expect(norm("To'lov")).toBe('tolov')
    expect(norm('Toʻlov')).toBe('tolov')
    expect(norm('To’lov')).toBe('tolov')
  })
  it('o‘zbek kirill yozuvi lotinga o‘tadi', () => {
    expect(norm('Тўлов')).toBe('tolov')
    expect(norm('Ислом молияси')).toBe('islom moliyasi')
  })
  it('tinish belgilari bo‘shliqqa aylanadi', () => {
    expect(norm('  Bank A — kartalar, (2026)!  ')).toBe('bank a kartalar 2026')
  })
})
