import { describe, expect, it } from 'vitest'

import { parseCbuDate, parseCbuResponse } from '../../src/lib/cbu'
import { formatDate, formatNumber, formatSigned } from '../../src/lib/format'
import { href, keyForSegment, pathSegments, switchLocaleFallback } from '../../src/lib/routes'

describe('format (V26 bilan bir xil)', () => {
  it('sanalar', () => {
    const d = new Date('2026-12-01T10:00:00+05:00')
    expect(formatDate(d, 'uz')).toBe('1-dekabr 2026')
    expect(formatDate(d, 'ru')).toBe('1 декабря 2026')
    expect(formatDate(d, 'en')).toBe('1 December 2026')
  })
  it('Toshkent vaqti bo‘yicha sana (UTC kechqurun → ertasi kun)', () => {
    expect(formatDate(new Date('2026-11-30T20:00:00Z'), 'uz')).toBe('1-dekabr 2026')
  })
  it('raqamlar', () => {
    expect(formatNumber(12029.22, 'uz')).toBe('12 029,22')
    expect(formatNumber(12029.22, 'en')).toBe('12,029.22')
    expect(formatSigned(11.52, 'uz')).toBe('+11,52')
    expect(formatSigned(-60.74, 'uz')).toBe('-60,74')
  })
})

describe('cbu', () => {
  it('sana', () => {
    expect(parseCbuDate('01.12.2026')?.toISOString()).toBe('2026-11-30T19:00:00.000Z')
    expect(parseCbuDate('2026-12-01')).toBeNull()
  })
  it('javob', () => {
    const row = (Ccy: string, Rate: string, Diff: string) => ({ Ccy, Rate, Diff, Date: '01.12.2026' })
    const rates = parseCbuResponse([row('USD', '12029.22', '11.52'), row('EUR', '13119.07', '-60.74'), row('RUB', '146.16', '-0.23'), row('GBP', '1', '0')])
    expect(rates?.map((r) => r.code)).toEqual(['USD', 'EUR', 'RUB'])
    expect(rates?.[1].diff).toBe(-60.74)
  })
  it('noto‘g‘ri javob joriy kurs sifatida qabul qilinmaydi', () => {
    expect(parseCbuResponse({ error: true })).toBeNull()
    expect(parseCbuResponse([{ Ccy: 'USD', Rate: 'x', Diff: '0', Date: '01.12.2026' }])).toBeNull()
  })
})

describe('routes', () => {
  it('oxirida slash, til prefiksi', () => {
    expect(href('uz')).toBe('/uz/')
    expect(href('ru', 'banks')).toBe('/ru/banki/')
    expect(href('en', 'authors', 'abdulla-butaev')).toBe('/en/authors/abdulla-butaev/')
  })
  it('teskari qidiruv', () => {
    expect(keyForSegment('ru', 'platezhi')).toBe('payments')
    expect(keyForSegment('uz', 'yoq')).toBeUndefined()
  })
  it('sluglar ASCII va har tilda takrorlanmaydi', () => {
    for (const l of ['uz', 'ru', 'en'] as const) {
      const all = Object.values(pathSegments).map((v) => v[l])
      for (const s of all) expect(s).toMatch(/^[a-z0-9-]+$/)
      expect(new Set(all).size).toBe(all.length)
    }
  })
})

describe('til tanlovi zaxira manzili (404 havola bermaydi)', () => {
  it('bo‘lim va ro‘yxat sahifalari — o‘sha tildagi shu sahifa', () => {
    expect(switchLocaleFallback('/uz/banklar/', 'ru')).toBe('/ru/banki/')
    expect(switchLocaleFallback('/uz/banklar/biror-maqola/', 'en')).toBe('/en/banks/')
    expect(switchLocaleFallback('/ru/o-proekte/', 'uz')).toBe('/uz/haqida/')
  })
  it('valyuta — o‘sha kod, ildizi (/uz/valyuta/) emas', () => {
    expect(switchLocaleFallback('/uz/valyuta/usd/', 'en')).toBe('/en/currency/usd/')
    expect(switchLocaleFallback('/en/currency/eur/', 'ru')).toBe('/ru/valyuta/eur/')
  })
  it('ildizi yo‘q sahifalar — bosh sahifa', () => {
    expect(switchLocaleFallback('/uz/authors/abdulla-butaev/', 'ru')).toBe('/ru/')
    expect(switchLocaleFallback('/uz/tashkilot/markaziy-bank/', 'en')).toBe('/en/')
    expect(switchLocaleFallback('/uz/mavzu/regulyatsiya/', 'ru')).toBe('/ru/')
  })
  it('bosh sahifa va noma’lum yo‘l', () => {
    expect(switchLocaleFallback('/uz/', 'ru')).toBe('/ru/')
    expect(switchLocaleFallback('/uz/nimadir/', 'en')).toBe('/en/')
  })
})
