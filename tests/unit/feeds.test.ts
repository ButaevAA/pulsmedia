import { describe, expect, it, vi } from 'vitest'

import {
  articleLastmod,
  buildAlternates,
  buildNewsSitemap,
  buildRobots,
  buildRss,
  buildSitemapIndex,
  buildUrlset,
  escapeXml,
  newsNow,
  parseSitemapName,
  resolveSiteUrl,
  rfc822,
  selectNews,
  w3cDate,
} from '../../src/lib/feeds'
import { indexNowActive, indexNowBody, indexNowKey, indexNowKeyFile, indexNowUrls, submitIndexNow } from '../../src/lib/indexnow'

const SITE = 'https://pulsnotes.uz'

describe('sanalar (+05:00)', () => {
  it('W3C va RFC 822', () => {
    expect(w3cDate('2026-11-30T16:03:00.000Z')).toBe('2026-11-30T21:03:00+05:00')
    expect(rfc822('2026-11-30T20:30:00.000Z')).toBe('Tue, 01 Dec 2026 01:30:00 +0500')
    expect(w3cDate(null)).toBeNull()
    expect(rfc822('bad')).toBeNull()
  })

  it('lastmod: contentUpdatedAt → firstPublishedAt, updatedAt emas', () => {
    expect(articleLastmod({ contentUpdatedAt: '2026-12-01T00:00:00Z', firstPublishedAt: '2026-11-01T00:00:00Z' })).toBe('2026-12-01T00:00:00Z')
    expect(articleLastmod({ firstPublishedAt: '2026-11-01T00:00:00Z', updatedAt: '2026-12-09T00:00:00Z' } as never)).toBe('2026-11-01T00:00:00Z')
  })
})

describe('sitemap', () => {
  it('sayt manzili: env → primaryDomain, oxirgi slashsiz', () => {
    expect(resolveSiteUrl(undefined, 'https://pulsnotes.uz/')).toBe('https://pulsnotes.uz')
    expect(resolveSiteUrl('http://localhost:3220', 'https://pulsnotes.uz')).toBe('http://localhost:3220')
  })

  it('hreflang: faqat jonli tarjimalar + x-default', () => {
    expect(buildAlternates(SITE, { uz: '/uz/banklar/a/', en: '/en/banks/a-en/' })).toEqual([
      { hreflang: 'uz', href: `${SITE}/uz/banklar/a/` },
      { hreflang: 'en', href: `${SITE}/en/banks/a-en/` },
      { hreflang: 'x-default', href: `${SITE}/uz/banklar/a/` },
    ])
    // O‘zbekchasi yo‘q: x-default birinchi mavjud tilga.
    expect(buildAlternates(SITE, { ru: '/ru/banki/b/' }).at(-1)).toEqual({ hreflang: 'x-default', href: `${SITE}/ru/banki/b/` })
    expect(buildAlternates(SITE, {})).toEqual([])
  })

  it('urlset: lastmod +05:00, xhtml:link, XML escape', () => {
    const xml = buildUrlset([
      { loc: `${SITE}/uz/banklar/a/`, lastmod: '2026-11-30T16:03:00Z', alternates: buildAlternates(SITE, { uz: '/uz/banklar/a/', ru: '/ru/banki/a/' }) },
      { loc: `${SITE}/uz/qidiruv/?q=a&b` },
    ])
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"')
    expect(xml).toContain('<lastmod>2026-11-30T21:03:00+05:00</lastmod>')
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="ru" href="https://pulsnotes.uz/ru/banki/a/"/>')
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="x-default" href="https://pulsnotes.uz/uz/banklar/a/"/>')
    expect(xml).toContain('?q=a&amp;b')
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
  })

  it('indeks va bola sitemap nomlari', () => {
    const xml = buildSitemapIndex([{ loc: `${SITE}/sitemaps/uz-pages.xml`, lastmod: '2026-11-30T16:03:00Z' }])
    expect(xml).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    expect(xml).toContain('<loc>https://pulsnotes.uz/sitemaps/uz-pages.xml</loc>')
    expect(parseSitemapName('ru-articles.xml')).toEqual({ locale: 'ru', kind: 'articles' })
    expect(parseSitemapName('kk-pages.xml')).toBeNull()
    expect(parseSitemapName('uz-search.xml')).toBeNull()
  })

  it('escapeXml boshqaruv belgilarini olib tashlaydi', () => {
    expect(escapeXml('a\u0001<b>"\'')).toBe('a&lt;b&gt;&quot;&apos;')
  })
})

describe('Google News sitemap', () => {
  it('oxirgi 2 kun, eng yangisi birinchi, PULS_TODAY', () => {
    const now = newsNow('2026-12-01')
    expect(now.toISOString()).toBe('2026-12-01T18:59:59.000Z')
    const items = [
      { id: 1, publishedAt: '2026-11-30T16:03:00Z' },
      { id: 2, publishedAt: '2026-11-29T18:00:00Z' }, // 2 kundan eski
      { id: 3, publishedAt: '2026-12-01T10:00:00Z' },
      { id: 4, publishedAt: '2026-12-02T10:00:00Z' }, // kelajakda
    ]
    expect(selectNews(items, now).map((i) => i.id)).toEqual([3, 1])
    expect(newsNow(undefined, new Date('2026-12-10T00:00:00Z')).toISOString()).toBe('2026-12-10T00:00:00.000Z')
  })

  it('ko‘pi bilan 1000 ta', () => {
    const many = Array.from({ length: 1200 }, (_, i) => ({ publishedAt: new Date(Date.parse('2026-12-01T10:00:00Z') - i * 1000).toISOString() }))
    expect(selectNews(many, newsNow('2026-12-01'))).toHaveLength(1000)
  })

  it('news: teglari', () => {
    const xml = buildNewsSitemap([{ loc: `${SITE}/ru/banki/x/`, title: 'Банк & карта', language: 'ru', publishedAt: '2026-11-30T16:03:00Z' }])
    expect(xml).toContain('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"')
    expect(xml).toContain('<news:name>puls.</news:name>')
    expect(xml).toContain('<news:language>ru</news:language>')
    expect(xml).toContain('<news:publication_date>2026-11-30T21:03:00+05:00</news:publication_date>')
    expect(xml).toContain('<news:title>Банк &amp; карта</news:title>')
  })
})

describe('RSS 2.0', () => {
  const rss = buildRss({
    title: 'puls. — Banklar',
    link: `${SITE}/uz/banklar/`,
    selfUrl: `${SITE}/uz/banklar/rss.xml`,
    description: 'Banklar, to‘lovlar va fintex.',
    language: 'uz',
    items: [
      { title: 'A <b>', link: `${SITE}/uz/banklar/a/`, description: 'Lead', pubDate: '2026-11-30T16:03:00Z', categories: ['Banklar', 'Kartalar'], authors: ['Abdulla Butaev'] },
      { title: 'B', link: `${SITE}/uz/banklar/b/`, pubDate: '2026-11-29T05:00:00Z' },
    ],
  })

  it('kanal va elementlar', () => {
    expect(rss).toContain('<rss version="2.0"')
    expect(rss).toContain('<atom:link href="https://pulsnotes.uz/uz/banklar/rss.xml" rel="self" type="application/rss+xml"/>')
    expect(rss).toContain('<language>uz</language>')
    expect(rss).toContain('<lastBuildDate>Mon, 30 Nov 2026 21:03:00 +0500</lastBuildDate>')
    expect(rss).toContain('<title>A &lt;b&gt;</title>')
    expect(rss).toContain('<guid isPermaLink="true">https://pulsnotes.uz/uz/banklar/a/</guid>')
    expect(rss).toContain('<pubDate>Mon, 30 Nov 2026 21:03:00 +0500</pubDate>')
    expect(rss).toContain('<category>Kartalar</category>')
    expect(rss).toContain('<dc:creator>Abdulla Butaev</dc:creator>')
    expect(rss.match(/<item>/g)).toHaveLength(2)
  })

  it('ko‘pi bilan 50 ta element', () => {
    const items = Array.from({ length: 60 }, (_, i) => ({ title: `T${i}`, link: `${SITE}/uz/banklar/t${i}/` }))
    const xml = buildRss({ title: 'puls.', link: `${SITE}/uz/`, selfUrl: `${SITE}/uz/rss.xml`, description: 'd', language: 'uz', items })
    expect(xml.match(/<item>/g)).toHaveLength(50)
  })
})

describe('robots.txt', () => {
  it('indekslash o‘chiq: hamma uchun Disallow: /', () => {
    const txt = buildRobots({ site: SITE, indexingEnabled: false, crawlers: { searchBots: true } })
    expect(txt).toContain('User-agent: *\nDisallow: /\n')
    expect(txt).not.toContain('Sitemap:')
    expect(txt).not.toContain('Googlebot')
  })

  it('standart: hammasi ruxsat, yopiq yo‘llar va sitemap', () => {
    const txt = buildRobots({ site: SITE, indexingEnabled: true, crawlers: null })
    expect(txt).toContain('User-agent: *\nAllow: /\nAllow: /api/v1/\nDisallow: /admin\nDisallow: /api/\nDisallow: /preview\n')
    for (const ua of ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'ChatGPT-User', 'Claude-User', 'GPTBot', 'ClaudeBot', 'Google-Extended', 'YandexBot', 'YandexAdditional']) {
      expect(txt).toContain(`User-agent: ${ua}\n`)
    }
    expect(txt).not.toMatch(/^Disallow: \/$/m)
    expect(txt).toContain('Sitemap: https://pulsnotes.uz/sitemap.xml')
    expect(txt).toContain('Sitemap: https://pulsnotes.uz/news-sitemap.xml')
  })

  it('o‘chirgichlar: o‘qitish botlari va Google-Extended yopiq, Googlebot har doim ochiq', () => {
    const txt = buildRobots({ site: SITE, indexingEnabled: true, crawlers: { trainingBots: false, googleExtended: false, searchBots: true, userFetchers: true, yandex: true } })
    expect(txt).toContain('User-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: Google-Extended\nDisallow: /\n')
    const allowGroup = txt.split('\n\n')[1]!
    expect(allowGroup).toContain('User-agent: Googlebot')
    expect(allowGroup).toContain('User-agent: YandexAdditional')
    expect(allowGroup).not.toContain('GPTBot')
    expect(allowGroup).toContain('Disallow: /admin')
  })

  it('/api/v1/ (Public Data API) standart ochiq istisno; maxsus ro‘yxat bo‘sh bo‘lsa — yo‘q (PLAN 12.2.5)', () => {
    const txt = buildRobots({ site: SITE, indexingEnabled: true, crawlers: null })
    expect(txt).toContain('User-agent: *\nAllow: /\nAllow: /api/v1/\nDisallow: /admin\nDisallow: /api/\n')
    expect(buildRobots({ site: SITE, indexingEnabled: true, crawlers: null, publicExceptions: [] })).not.toContain('Allow: /api/v1/')
  })
})

describe('IndexNow', () => {
  it('kalit va yoqilganlik', () => {
    expect(indexNowKey({})).toBeNull()
    expect(indexNowKey({ INDEXNOW_KEY: 'short' })).toBeNull()
    expect(indexNowKey({ INDEXNOW_KEY: 'abcdef0123456789' })).toBe('abcdef0123456789')
    expect(indexNowActive({ INDEXNOW_KEY: 'abcdef0123456789', NODE_ENV: 'development' })).toBe(false)
    expect(indexNowActive({ INDEXNOW_KEY: 'abcdef0123456789', NODE_ENV: 'production' })).toBe(true)
    expect(indexNowActive({ NODE_ENV: 'production' })).toBe(false)
  })

  it('kalit fayli faqat /{kalit}.txt da', async () => {
    const env = { INDEXNOW_KEY: 'abcdef0123456789' }
    expect(indexNowKeyFile('/robots.txt', env)).toBeNull()
    expect(indexNowKeyFile('/abcdef0123456789.txt', {})).toBeNull()
    const res = indexNowKeyFile('/abcdef0123456789.txt', env)!
    expect(await res.text()).toBe('abcdef0123456789')
  })

  it('qaysi URL’lar: nashr, slug o‘zgarishi, olib tashlash, mazmunli yangilanish', () => {
    expect(indexNowUrls({ urls: [] }, { urls: ['/uz/banklar/a/', '/ru/banki/a/'] })).toEqual(['/uz/banklar/a/', '/ru/banki/a/'])
    expect(indexNowUrls({ urls: ['/uz/banklar/a/'] }, { urls: ['/uz/banklar/b/'] })).toEqual(['/uz/banklar/a/', '/uz/banklar/b/'])
    expect(indexNowUrls({ urls: ['/uz/banklar/a/'] }, { urls: [] })).toEqual(['/uz/banklar/a/'])
    expect(indexNowUrls({ urls: ['/uz/banklar/a/'], contentUpdatedAt: null }, { urls: ['/uz/banklar/a/'], contentUpdatedAt: '2026-12-01T00:00:00Z' })).toEqual(['/uz/banklar/a/'])
    // Mazmunsiz o‘zgarish (banner, ichki maydon): xabar yo‘q.
    expect(indexNowUrls({ urls: ['/uz/banklar/a/'], contentUpdatedAt: 'x' }, { urls: ['/uz/banklar/a/'], contentUpdatedAt: 'x' })).toEqual([])
    expect(indexNowUrls({ urls: [] }, { urls: [] })).toEqual([])
  })

  it('so‘rov tanasi', () => {
    expect(indexNowBody(SITE, 'abcdef0123456789', [`${SITE}/uz/`])).toEqual({
      host: 'pulsnotes.uz',
      key: 'abcdef0123456789',
      keyLocation: 'https://pulsnotes.uz/abcdef0123456789.txt',
      urlList: ['https://pulsnotes.uz/uz/'],
    })
  })

  it('xatolar tashlanmaydi, faqat logga yoziladi', async () => {
    const errors: string[] = []
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      if (String(url).includes('yandex')) throw new Error('timeout')
      return new Response('', { status: 202 })
    }) as unknown as typeof fetch
    await expect(submitIndexNow(SITE, [`${SITE}/uz/`], { key: 'abcdef0123456789', fetchImpl, retryDelayMs: 0, logger: { error: (m) => errors.push(m) } })).resolves.toBeUndefined()
    // api.indexnow.org: 1 marta (202); yandex: 1 + 1 qayta urinish.
    expect(fetchImpl).toHaveBeenCalledTimes(3)
    expect(errors).toEqual(['[indexnow] https://yandex.com/indexnow: timeout, qayta urinish', '[indexnow] https://yandex.com/indexnow: timeout'])
  })

  it('qayta urinish: faqat 429/5xx, 4xx da emas', async () => {
    const statuses = [503, 200]
    const fetchImpl = vi.fn(async () => new Response('', { status: statuses.shift() ?? 200 })) as unknown as typeof fetch
    await submitIndexNow(SITE, [`${SITE}/uz/`], { key: 'abcdef0123456789', fetchImpl, retryDelayMs: 0, endpoints: ['https://api.indexnow.org/indexnow'], logger: { error: () => undefined } })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    const bad = vi.fn(async () => new Response('', { status: 403 })) as unknown as typeof fetch
    await submitIndexNow(SITE, [`${SITE}/uz/`], { key: 'abcdef0123456789', fetchImpl: bad, retryDelayMs: 0, endpoints: ['https://api.indexnow.org/indexnow'], logger: { error: () => undefined } })
    expect(bad).toHaveBeenCalledTimes(1)
  })
})
