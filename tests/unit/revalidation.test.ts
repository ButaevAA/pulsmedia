import { describe, expect, it } from 'vitest'

import { articleCachePlan, homeCachePaths, LISTING_ROUTE_PATTERN } from '@/lib/revalidation'

describe('maqola nashri: faqat kerakli sahifalar keshi yangilanadi', () => {
  it('maqola, bosh sahifa, ro‘yxatlar, mavzu va muallif — butun til emas', () => {
    const plan = articleCachePlan({
      locales: ['uz', 'ru'],
      articlePaths: ['/uz/banklar/yangi-maqola/', '/ru/banki/novaya-statya/', null],
      topicSlugs: { uz: ['raqamli-banking'], ru: ['tsifrovoy-banking'] },
      authorSlugs: ['puls-tahririyati'],
    })
    expect(plan.paths.sort()).toEqual(
      [
        '/uz/banklar/yangi-maqola/',
        '/ru/banki/novaya-statya/',
        '/uz/',
        '/ru/',
        '/uz/mavzu/raqamli-banking/',
        '/ru/tema/tsifrovoy-banking/',
        '/uz/authors/puls-tahririyati/',
        '/ru/authors/puls-tahririyati/',
      ].sort(),
    )
    expect(plan.patterns).toEqual([LISTING_ROUTE_PATTERN])
    // Til bo‘yicha butun layout (barcha sahifalar) yangilanmaydi.
    expect(plan.paths).not.toContain('/en/')
    expect(plan.patterns).not.toContain('/uz/')
  })

  it('hech narsa o‘zgarmasa — bo‘sh reja', () => {
    expect(articleCachePlan({ locales: [], articlePaths: [] })).toEqual({ paths: [], patterns: [] })
  })

  it('Homepage global: faqat bosh sahifalar', () => {
    expect(homeCachePaths(['uz', 'ru', 'en'])).toEqual(['/uz/', '/ru/', '/en/'])
  })
})
