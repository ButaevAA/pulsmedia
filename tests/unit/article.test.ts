import { describe, expect, it } from 'vitest'

import { promoSvg, promoText } from '../../src/lib/promo'
import { articleHref, sectionKeyForSegment } from '../../src/lib/routes'

describe('maqola manzillari', () => {
  it('bo‘lim bo‘lagini har tilda taniydi', () => {
    expect(sectionKeyForSegment('uz', 'banklar')).toBe('banks')
    expect(sectionKeyForSegment('ru', 'platezhi')).toBe('payments')
    expect(sectionKeyForSegment('en', 'mavzular')).toBeUndefined()
  })
  it('maqola URL’i: /{til}/{bo‘lim}/{slug}/', () => {
    expect(articleHref('uz', 'banks', 'stavka')).toBe('/uz/banklar/stavka/')
    expect(articleHref('en', 'fintech', 'ziina')).toBe('/en/fintech/ziina/')
    expect(articleHref('uz', undefined, 'x')).toBe('/uz/')
  })
})

describe('V26 Telegram bannerlari', () => {
  it('rail banneri V26 o‘lchamida va tilga mos', () => {
    const svg = promoSvg('rail', 'uz')
    expect(svg).toContain('width="300" height="500"')
    expect(svg).toContain('Dayjestlar.')
    expect(promoSvg('rail', 'ru')).toContain('Дайджесты.')
  })
  it('noma’lum til o‘zbekchaga qaytadi', () => {
    expect(promoText('de').join).toBe('Telegram kanaliga qo‘shilish')
  })
})
