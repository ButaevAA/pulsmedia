import { describe, expect, it } from 'vitest'

import { isLocale, locales, toIsoWithOffset } from '../../src/lib/i18n'

describe('i18n', () => {
  it('uch til', () => {
    expect(locales).toEqual(['uz', 'ru', 'en'])
    expect(isLocale('ru')).toBe(true)
    expect(isLocale('kk')).toBe(false)
  })

  it('sanalar +05:00 bilan (Asia/Samarkand)', () => {
    expect(toIsoWithOffset(new Date('2026-12-07T10:00:00Z'))).toBe('2026-12-07T15:00:00+05:00')
    expect(toIsoWithOffset(new Date('2026-12-31T21:30:00Z'))).toBe('2027-01-01T02:30:00+05:00')
  })
})
