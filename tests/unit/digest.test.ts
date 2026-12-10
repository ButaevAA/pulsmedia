import { describe, expect, it } from 'vitest'

import { getDigestDictionary } from '../../src/lib/dict-digest'
import { checkDigestReadiness, isValidDate, type DigestForCheck } from '../../src/lib/digest-readiness'
import { digestHref, digestKindForSegment } from '../../src/lib/routes'

describe('dayjest manzillari', () => {
  it('arxiv, tur va nashr URL’lari har tilda', () => {
    expect(digestHref('uz')).toBe('/uz/dayjest/')
    expect(digestHref('uz', 'morning')).toBe('/uz/dayjest/tongi/')
    expect(digestHref('uz', 'evening', '2026-11-28')).toBe('/uz/dayjest/kechki/2026-11-28/')
    expect(digestHref('ru', 'morning', '2026-11-28')).toBe('/ru/daydzhest/utrenniy/2026-11-28/')
    expect(digestHref('en', 'evening')).toBe('/en/digest/evening/')
  })
  it('tur bo‘lagini taniydi', () => {
    expect(digestKindForSegment('uz', 'tongi')).toBe('morning')
    expect(digestKindForSegment('ru', 'vecherniy')).toBe('evening')
    expect(digestKindForSegment('en', 'tongi')).toBeUndefined()
  })
  it('sana tekshiruvi', () => {
    expect(isValidDate('2026-11-28')).toBe(true)
    expect(isValidDate('2026-02-30')).toBe(false)
    expect(isValidDate('28-11-2026')).toBe(false)
  })
})

describe('dayjest matnlari', () => {
  it('arxiv tavsifi V26 dagi kabi (3 kun, 6 nashr)', () => {
    expect(getDigestDictionary('uz').archiveDesc(3, 6)).toBe('Uch kun, oltita mustaqil nashr. Har birining tarkibi va sanasi alohida.')
    expect(getDigestDictionary('ru').items(3)).toBe('3 пункта')
    expect(getDigestDictionary('en').items(1)).toBe('1 item')
  })
})

describe('dayjest nashr qoidasi', () => {
  const item = { title: 'Sarlavha', summary: 'Mazmun' }
  const base: DigestForCheck = {
    kind: 'morning',
    date: '2026-11-28',
    itemsCount: 1,
    articleLive: [{ uz: true, ru: true, en: true }],
    variants: {
      uz: { translationStatus: 'ready', items: [item] },
      ru: { translationStatus: 'ready', items: [item] },
      en: { translationStatus: 'ready', items: [item] },
    },
  }
  it('uch til tayyor — nashr qilinadi', () => {
    const r = checkDigestReadiness(base)
    expect(r.status).toBe('ready')
    expect(r.publishLocales).toEqual(['uz', 'ru', 'en'])
  })
  it('bir til yetishmasa — istisnosiz to‘siladi', () => {
    const r = checkDigestReadiness({ ...base, variants: { ...base.variants, en: { translationStatus: 'draft', items: [item] } } })
    expect(r.blocking.map((i) => i.code)).toContain('locales')
    expect(r.publishLocales).toEqual([])
  })
  it('istisno bilan faqat tayyor tillar', () => {
    const r = checkDigestReadiness({ ...base, exception: { enabled: true, reason: 'Tezkor nashr' }, variants: { uz: base.variants.uz } })
    expect(r.publishLocales).toEqual(['uz'])
  })
  it('tayyor tilda bo‘sh band sarlavhasi to‘siladi', () => {
    const r = checkDigestReadiness({ ...base, variants: { ...base.variants, ru: { translationStatus: 'ready', items: [{ title: '', summary: 'x' }] } } })
    expect(r.blocking.some((i) => i.code === 'itemTitle' && i.locale === 'ru')).toBe(true)
  })
})
