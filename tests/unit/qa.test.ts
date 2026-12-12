import { describe, expect, it } from 'vitest'

import { articleRef, isLocaleMap, loc, type QaArticle, type QaAuthor } from '../../src/lib/qa/common'
import { indexingStatus } from '../../src/lib/qa/indexing'
import { auditLinks, buildSiteIndex, classifyLink, extractLinks, resolveInternal } from '../../src/lib/qa/links'
import { countMetadataIssues, metadataProblems } from '../../src/lib/qa/metadata'
import { extractScores, readinessProblems } from '../../src/lib/qa/readiness'
import { buildReport, canSeeQa, reportCounts } from '../../src/lib/qa/report'
import { staleArticles, staleAuthors } from '../../src/lib/qa/stale'
import { missingTranslations } from '../../src/lib/qa/translations'

const lex = (...children: unknown[]) => ({ root: { type: 'root', children: [{ type: 'paragraph', children }] } })
const link = (url: string, text = 'havola', extra: Record<string, unknown> = {}) => ({ type: 'link', fields: { url, linkType: 'custom', ...extra }, children: [{ type: 'text', text }] })

const DESC = 'Markaziy bank kiberxavfsizlik talablari loyihasini jamoatchilik muhokamasiga chiqardi.' // 85 belgi

const art = (over: Partial<QaArticle> = {}): QaArticle => ({
  id: 1,
  _status: 'published',
  section: { id: 10, key: 'banks' },
  title: { uz: 'Sarlavha', ru: 'Заголовок', en: 'Headline' },
  slug: { uz: 'sarlavha', ru: 'zagolovok', en: 'headline' },
  lead: { uz: DESC, ru: DESC + ' ru', en: DESC + ' en' },
  seoTitle: { uz: 'SEO uz', ru: 'SEO ru', en: 'SEO en' },
  seoDescription: { uz: DESC, ru: DESC + ' ru', en: DESC + ' en' },
  translationStatus: { uz: 'ready', ru: 'ready', en: 'ready' },
  liveLocales: ['uz', 'ru', 'en'],
  cover: { id: 5, alt: { uz: 'Alt', ru: 'Alt', en: 'Alt' } },
  ...over,
})

describe('qa/common', () => {
  it('locale map va oddiy qiymat', () => {
    expect(isLocaleMap({ uz: 'a' })).toBe(true)
    expect(isLocaleMap({ root: {} })).toBe(false)
    expect(loc({ uz: 'a', ru: null }, 'ru')).toBeUndefined()
    expect(loc('oddiy', 'en')).toBe('oddiy')
  })
  it('admin va public manzillar faqat live tillar uchun', () => {
    const r = articleRef(art({ liveLocales: ['uz'] }))
    expect(r.adminUrl).toBe('/admin/collections/articles/1')
    expect(r.publicUrls).toEqual([{ locale: 'uz', url: '/uz/banklar/sarlavha/' }])
    // Bo‘lim id bo‘lib kelsa — xarita orqali
    expect(articleRef(art({ section: 10, liveLocales: ['ru'] }), new Map([['10', 'fintech']])).publicUrls[0].url).toBe('/ru/fintekh/zagolovok/')
    expect(articleRef(art({ _status: 'draft' })).publicUrls).toEqual([])
  })
})

describe('1. yetishmayotgan tarjimalar', () => {
  it('faqat UZ live → RU, EN yetishmaydi, holatlar bilan', () => {
    const rows = missingTranslations([
      art({ id: 1 }),
      art({ id: 2, liveLocales: ['uz'], translationStatus: { uz: 'ready', ru: 'draft' } }),
      art({ id: 3, _status: 'draft', liveLocales: [] }),
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0].id).toBe(2)
    expect(rows[0].missing).toEqual(['ru', 'en'])
    expect(rows[0].statuses).toEqual({ uz: 'ready', ru: 'draft', en: null })
  })
})

describe('2. tayyorlik muammolari va ballar', () => {
  it('ball shakllari ehtiyotkorlik bilan o‘qiladi', () => {
    expect(extractScores(null)).toBeNull()
    expect(extractScores({ status: 'fix', blocking: [] })).toBeNull()
    expect(extractScores({ uz: { seo: 8.5, geo: { score: 9 } } })?.uz).toEqual({ seo: 8.5, geo: 9 })
    expect(extractScores({ scores: { ru: { seoScore: 7, geoScore: '6.5' } } })?.ru).toEqual({ seo: 7, geo: 6.5 })
    expect(extractScores({ scores: { seo: { en: 9 }, geo: { en: 9.5 } } })?.en).toEqual({ seo: 9, geo: 9.5 })
    const s = extractScores({ locales: { uz: { seo: { total: 10 } } } })!
    expect(s.uz).toEqual({ seo: 10, geo: null })
    expect(s.ru).toEqual({ seo: null, geo: null })
  })
  it('muammosizlar chiqmaydi; ballar bo‘yicha eng pasti birinchi', () => {
    const rows = readinessProblems([
      art({ id: 1, readiness: { status: 'ready', blocking: [], warnings: [] } }),
      art({ id: 2, _status: 'draft', readiness: { status: 'fix', blocking: [{ code: 'title', locale: 'ru', message: 'Sarlavha bo‘sh.' }], warnings: [{ code: 'cover', message: 'Muqova yo‘q.' }] } }),
      art({ id: 3, readiness: { status: 'review', blocking: [], warnings: [{ code: 'alt', message: 'Alt yo‘q.' }], uz: { seo: 9, geo: 9 } } }),
      art({ id: 4, readiness: { status: 'review', blocking: [], warnings: [{ code: 'x', message: 'X' }], uz: { seo: 6, geo: 9 } } }),
      art({ id: 5 }),
    ])
    expect(rows.map((r) => r.id)).toEqual([4, 3, 2])
    expect(rows[0].minScore).toBe(6)
    const draft = rows[2]
    expect(draft.blockingCount).toBe(1)
    expect(draft.messages[0]).toEqual({ kind: 'blocking', text: 'RU: Sarlavha bo‘sh.' })
    expect(draft.scores).toBeNull()
    expect(draft.publicUrls).toEqual([])
  })
})

describe('3. metadata', () => {
  it('to‘liq material — muammo yo‘q', () => {
    expect(metadataProblems([art()])).toEqual([])
  })
  it('yo‘q, takroriy, alt, uzun va qisqa tavsif', () => {
    const long = 'x'.repeat(161)
    const rows = metadataProblems([
      art({ id: 1, liveLocales: ['uz'], seoTitle: { uz: '' }, seoDescription: { uz: '' }, lead: { uz: 'Qisqa.' }, cover: { id: 5, alt: { uz: '' } } }),
      art({ id: 2, liveLocales: ['uz'], seoTitle: { uz: 'Bir xil' }, seoDescription: { uz: long } }),
      art({ id: 3, liveLocales: ['uz'], seoTitle: { uz: ' bir  xil ' } }),
    ])
    const byId = Object.fromEntries(rows.map((r) => [r.id, r.issues.map((i) => i.code)]))
    expect(byId[1]).toEqual(['seoTitleMissing', 'seoDescriptionMissing', 'coverAlt', 'descriptionShort'])
    expect(byId[2]).toEqual(['titleDuplicate', 'descriptionLong'])
    expect(byId[3]).toEqual(['titleDuplicate'])
    expect(rows.find((r) => r.id === 2)!.issues[0].others).toEqual([3])
    expect(countMetadataIssues(rows).titleDuplicate).toBe(2)
  })
  it('muqova populyatsiya qilinmagan bo‘lsa alt tekshirilmaydi', () => {
    expect(metadataProblems([art({ cover: 5 })])).toEqual([])
  })
})

describe('4. havolalar', () => {
  const body = lex(
    link('https://cbu.uz/uz/press/1/', 'Markaziy bank'),
    link('https://pulsnotes.uz/uz/banklar/sarlavha/'),
    link('/ru/banki/yoq-maqola/'),
    link('/uz/banklar/eski-slug'),
    link('/uz/mavzu/kartalar/?ref=1#x'),
    link('mailto:info@pulsnotes.uz'),
    { type: 'link', fields: { linkType: 'internal', doc: { relationTo: 'articles', value: { id: 99 } } }, children: [{ type: 'text', text: 'ichki' }] },
  )
  it('Lexical link tugunlari olinadi', () => {
    const links = extractLinks(body)
    expect(links).toHaveLength(7)
    expect(links[0]).toMatchObject({ url: 'https://cbu.uz/uz/press/1/', text: 'Markaziy bank' })
    expect(links[6].doc).toEqual({ relationTo: 'articles', id: 99 })
    expect(extractLinks(null)).toEqual([])
  })
  it('turi va yo‘l normallashtiriladi', () => {
    expect(classifyLink('https://www.pulsnotes.uz/uz/banklar/a?x=1')).toEqual({ kind: 'internal', path: '/uz/banklar/a/' })
    expect(classifyLink('/uz/')).toEqual({ kind: 'internal', path: '/uz/' })
    expect(classifyLink('https://cbu.uz/x')).toEqual({ kind: 'external', host: 'cbu.uz' })
    expect(classifyLink('#top').kind).toBe('skip')
    expect(classifyLink('tel:+998').kind).toBe('skip')
  })
  it('ichki yo‘llar mavjud sahifalar va yo‘naltirishlar bilan tekshiriladi', () => {
    const idx = buildSiteIndex({
      articles: [art(), art({ id: 2, _status: 'draft', slug: { uz: 'draft-slug' } })],
      topics: [{ slug: { uz: 'kartalar', ru: 'karty' } }],
      authors: [{ slug: 'abdulla-butaev' }],
      organizations: [{ slug: 'cbu' }],
      datasets: [{ slug: 'bank-assets' }],
      redirects: [{ from: '/uz/banklar/eski-slug/', to: '/uz/banklar/sarlavha/' }, { from: '/uz/banklar/tashqi/', to: 'https://example.com/' }],
    })
    expect(resolveInternal('/uz/', idx).status).toBe('ok')
    expect(resolveInternal('/uz/banklar/', idx).status).toBe('ok')
    expect(resolveInternal('/ru/novosti/', idx).status).toBe('ok')
    expect(resolveInternal('/uz/banklar/sarlavha/', idx).status).toBe('ok')
    expect(resolveInternal('/uz/fintex/sarlavha/', idx).status).toBe('broken') // boshqa bo‘lim
    expect(resolveInternal('/uz/banklar/draft-slug/', idx).status).toBe('broken')
    expect(resolveInternal('/uz/banklar/eski-slug/', idx)).toEqual({ status: 'redirect', target: '/uz/banklar/sarlavha/' })
    expect(resolveInternal('/uz/banklar/tashqi/', idx)).toEqual({ status: 'redirect', target: 'https://example.com/' })
    expect(resolveInternal('/uz/mavzu/kartalar/', idx).status).toBe('ok')
    expect(resolveInternal('/uz/mavzu/karty/', idx).status).toBe('broken') // boshqa tilning slugi
    expect(resolveInternal('/en/authors/abdulla-butaev/', idx).status).toBe('ok')
    expect(resolveInternal('/uz/tashkilot/cbu/', idx).status).toBe('ok')
    expect(resolveInternal('/uz/data/bank-assets/', idx).status).toBe('ok')
    expect(resolveInternal('/uz/dayjest/tongi/2026-11-28/', idx).status).toBe('ok')
    expect(resolveInternal('/uz/yoq-bolim/', idx).status).toBe('broken')
    expect(resolveInternal('/de/', idx).status).toBe('broken')
  })
  it('audit: singanlar va tashqi ro‘yxat', () => {
    const a = art({ body: { uz: body } })
    const idx = buildSiteIndex({ articles: [a], topics: [{ slug: { uz: 'kartalar' } }], redirects: [{ from: '/uz/banklar/eski-slug/', to: '/uz/banklar/sarlavha/' }] })
    const r = auditLinks([a], idx)
    expect(r.external.map((e) => e.host)).toEqual(['cbu.uz'])
    expect(r.internalTotal).toBe(5)
    expect(r.internal.map((i) => [i.url, i.status])).toEqual([
      ['/ru/banki/yoq-maqola/', 'broken'],
      ['/uz/banklar/eski-slug', 'redirect'],
      ['articles #99', 'broken'],
    ])
  })
})

describe('5. eskirgan kontent', () => {
  const now = new Date('2026-12-12T00:00:00Z')
  it('sanasiz, eski va manbasiz materiallar', () => {
    const rows = staleArticles([
      art({ id: 1, sources: [{ name: 'MB', url: 'https://cbu.uz', checkedAt: '2026-12-01T00:00:00Z' }] }),
      art({ id: 2, sources: [{ name: 'MB', url: 'https://cbu.uz', checkedAt: '2026-01-01T00:00:00Z' }], facts: [{ checkedAt: null }] }),
      art({ id: 3 }),
      art({ id: 4, sources: [{ name: 'MB', url: 'x', ref: { id: 1, lastCheckedAt: '2026-11-30T00:00:00Z' } }] }),
    ], now)
    // Hech tekshirilmaganlar birinchi, keyin eng eski sana; yaqinda tekshirilganlar (1, 4 — ref.lastCheckedAt) chiqmaydi.
    expect(rows.map((r) => r.id)).toEqual([3, 2])
    const r2 = rows.find((r) => r.id === 2)!
    expect(r2).toMatchObject({ total: 2, missing: 1, old: 1 })
    expect(rows.find((r) => r.id === 3)!.reason).toBe('Manba ham, fakt ham kiritilmagan.')
  })
  it('bio bo‘sh mualliflar, asoschi birinchi', () => {
    const authors: QaAuthor[] = [
      { id: 1, name: { uz: 'Tahririyat' }, slug: 'puls', kind: 'organization', shortBio: { uz: 'a', ru: 'b', en: 'c' }, bio: { uz: lex({ type: 'text', text: 'x' }), ru: lex({ type: 'text', text: 'x' }), en: lex({ type: 'text', text: 'x' }) } },
      { id: 2, name: { uz: 'Ali' }, slug: 'ali', shortBio: { uz: 'bio' } },
      { id: 3, name: { uz: 'Abdulla Butaev' }, slug: 'abdulla-butaev', isFounder: true, shortBio: { uz: 'bio', ru: 'био', en: 'bio' }, bioReviewedAt: '2026-11-01T00:00:00Z' },
    ]
    const rows = staleAuthors(authors, now)
    expect(rows.map((r) => r.id)).toEqual([3, 2])
    expect(rows[0]).toMatchObject({ shortBioMissing: [], bioMissing: ['uz', 'ru', 'en'], reviewStale: false, publicUrl: '/uz/authors/abdulla-butaev/' })
    expect(rows[1]).toMatchObject({ shortBioMissing: ['ru', 'en'], reviewStale: true })
  })
})

describe('6. indekslash va hisobot', () => {
  it('standart: indekslash o‘chiq, botlar ruxsat, kodlar yo‘q, tashqi xizmatlar ulanmagan', () => {
    const s = indexingStatus(null)
    expect(s.indexingEnabled).toBe(false)
    expect(s.crawlers.every((c) => c.enabled)).toBe(true)
    expect(s.verification.map((v) => v.present)).toEqual([false, false, false])
    expect(s.files.map((f) => f.url)).toEqual(['/robots.txt', '/sitemap.xml', '/news-sitemap.xml'])
    expect(s.external.every((e) => !/\d/.test(e.status))).toBe(true)
    const t = indexingStatus({ indexingEnabled: true, crawlers: { trainingBots: false }, googleVerification: ' abc ' })
    expect(t.crawlers.find((c) => c.key === 'trainingBots')!.enabled).toBe(false)
    expect(t.verification[0].present).toBe(true)
  })
  it('buildReport + sonlar + rol', () => {
    const r = buildReport({
      published: [art({ id: 1, liveLocales: ['uz'], body: { uz: lex(link('/uz/banklar/yoq/')) } })],
      latest: [art({ id: 1, readiness: { status: 'review', blocking: [], warnings: [{ message: 'W' }] } })],
      sections: [{ id: 10, key: 'banks' }],
      topics: [], authors: [], organizations: [], datasets: [], redirects: [],
      settings: { indexingEnabled: false },
      now: new Date('2026-12-12T00:00:00Z'),
    })
    expect(reportCounts(r)).toEqual({ translations: 1, readiness: 1, metadata: 0, brokenLinks: 1, stale: 1, indexingEnabled: false })
    expect(canSeeQa({ role: 'admin' })).toBe(true)
    expect(canSeeQa({ role: 'editor' })).toBe(true)
    expect(canSeeQa({ role: 'author' })).toBe(false)
    expect(canSeeQa(null)).toBe(false)
  })
})
