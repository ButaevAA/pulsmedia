import { describe, expect, it } from 'vitest'

import { checkReadiness, type ArticleForCheck, type ArticleVariant } from '../../src/lib/readiness'
import { slugify } from '../../src/lib/slugify'

const variant = (over: Partial<ArticleVariant> = {}): ArticleVariant => ({
  title: 'Sarlavha',
  slug: 'sarlavha',
  lead: 'Qisqa kirish',
  bodyText: 'Matn',
  keyPoints: ['Fikr'],
  coverAlt: 'Alt',
  translationStatus: 'ready',
  ...over,
})
const base = (over: Partial<ArticleForCheck> = {}): ArticleForCheck => ({
  format: 'news',
  section: 'banks',
  authorsCount: 1,
  hasCover: true,
  sourcesCount: 1,
  variants: { uz: variant(), ru: variant({ slug: 'zagolovok' }), en: variant({ slug: 'headline' }) },
  ...over,
})

describe('nashrga tayyorlik', () => {
  it('uch til tayyor → Tayyor', () => {
    const r = checkReadiness(base())
    expect(r.status).toBe('ready')
    expect(r.publishLocales).toEqual(['uz', 'ru', 'en'])
  })
  it('bir til yo‘q → nashr to‘xtaydi', () => {
    const r = checkReadiness(base({ variants: { uz: variant(), ru: variant() } }))
    expect(r.status).toBe('fix')
    expect(r.blocking.map((i) => i.code)).toContain('locales')
  })
  it('sababli istisno → faqat tayyor tillar', () => {
    const r = checkReadiness(base({ variants: { uz: variant(), ru: variant() }, exception: { enabled: true, reason: 'Tezkor xabar' } }))
    expect(r.status).toBe('review')
    expect(r.publishLocales).toEqual(['uz', 'ru'])
  })
  it('sababsiz istisno qabul qilinmaydi', () => {
    expect(checkReadiness(base({ variants: { uz: variant() }, exception: { enabled: true, reason: ' ' } })).status).toBe('fix')
  })
  it('muallifsiz, manbasiz yangilik, noindex → to‘suvchi', () => {
    const codes = checkReadiness(base({ authorsCount: 0, sourcesCount: 0, robots: { noindex: true } })).blocking.map((i) => i.code)
    expect(codes).toEqual(expect.arrayContaining(['author', 'source', 'noindex']))
  })
  it('tayyor tilda bo‘sh maydon va slug to‘qnashuvi', () => {
    const r = checkReadiness(base({ variants: { uz: variant({ lead: '' }), ru: variant(), en: variant() }, slugConflicts: { en: true } }))
    expect(r.blocking).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'lead', locale: 'uz' }), expect.objectContaining({ code: 'slugConflict', locale: 'en' })]))
  })
  it('alt yo‘q → ogohlantirish', () => {
    const r = checkReadiness(base({ variants: { uz: variant({ coverAlt: '' }), ru: variant(), en: variant() } }))
    expect(r.status).toBe('review')
  })
})

describe('slugify', () => {
  it('o‘zbekcha apostroflar', () => {
    expect(slugify('To‘lovning oxirgi qadami')).toBe('tolovning-oxirgi-qadami')
    expect(slugify('Gʻalla va oʻsish')).toBe('galla-va-osish')
  })
  it('ruscha', () => {
    expect(slugify('Банки и платежи: что изменится')).toBe('banki-i-platezhi-chto-izmenitsya')
  })
  it('inglizcha', () => {
    expect(slugify('Ziina raises $52M — Series B')).toBe('ziina-raises-52m-series-b')
  })
})
