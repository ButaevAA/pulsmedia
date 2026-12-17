import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { apiUrl, buildHubRobots, hubCollectionLd, hubDecision, hubIndexable, hubSitemapUrls, isHubHost, isThin, mainUrl, THIN_MIN, type HubPageRef } from '../../src/lib/hub'
import { proxy } from '../../src/proxy'

const ENV = { site: process.env.NEXT_PUBLIC_SITE_URL, hub: process.env.NEXT_PUBLIC_HUB_URL, host: process.env.HUB_HOST }

function run(url: string, host?: string) {
  const req = new NextRequest(url, host ? { headers: { host } } : undefined)
  const res = proxy(req)
  return { status: res.status, location: res.headers.get('location'), rewrite: res.headers.get('x-middleware-rewrite') }
}

const hub = (path: string) => run(`http://agents.localhost:3280${path}`, 'agents.localhost:3280')
const main = (path: string) => run(`http://localhost:3280${path}`, 'localhost:3280')

beforeEach(() => {
  process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3280'
  process.env.NEXT_PUBLIC_HUB_URL = 'http://agents.localhost:3280'
  delete process.env.HUB_HOST
})
afterEach(() => {
  for (const [k, v] of [
    ['NEXT_PUBLIC_SITE_URL', ENV.site],
    ['NEXT_PUBLIC_HUB_URL', ENV.hub],
    ['HUB_HOST', ENV.host],
  ] as const) {
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
})

describe('hub host detection', () => {
  it('agents.pulsnotes.uz, agents.localhost (port bilan) — hub', () => {
    expect(isHubHost('agents.pulsnotes.uz')).toBe(true)
    expect(isHubHost('agents.localhost:3280')).toBe(true)
    expect(isHubHost('AGENTS.pulsnotes.uz:443')).toBe(true)
  })
  it('asosiy host, www va bo‘sh — hub emas', () => {
    expect(isHubHost('pulsnotes.uz')).toBe(false)
    expect(isHubHost('www.pulsnotes.uz')).toBe(false)
    expect(isHubHost('localhost:3280')).toBe(false)
    expect(isHubHost('')).toBe(false)
    expect(isHubHost(null)).toBe(false)
    expect(isHubHost('myagents.example.com')).toBe(false)
  })
  it('HUB_HOST env bilan boshqa host', () => {
    expect(isHubHost('kb.example.org', 'kb.example.org')).toBe(true)
    process.env.HUB_HOST = 'hub.example.org'
    expect(isHubHost('hub.example.org:8080')).toBe(true)
    expect(isHubHost('example.org')).toBe(false)
  })
})

describe('proxy on hub host', () => {
  it('hub bo‘limlari va bosh sahifa → ichki /_hub/ rewrite (so‘rov saqlanadi)', () => {
    expect(hub('/uz/').rewrite).toContain('/_hub/uz/')
    for (const s of ['banks', 'fintech', 'payments', 'statistics', 'datasets', 'regulations', 'islamic-finance', 'research', 'questions', 'about', 'search']) {
      const r = hub(`/ru/${s}/`)
      expect(r.rewrite, s).toContain(`/_hub/ru/${s}/`)
    }
    expect(hub('/en/search/?q=bank').rewrite).toMatch(/\/_hub\/en\/search\/\?q=bank$/)
    expect(hub('/uz/regulations/?type=law&status=in-force').rewrite).toContain('/_hub/uz/regulations/?type=law&status=in-force')
    expect(hub('/robots.txt').rewrite).toContain('/_hub/robots.txt')
    expect(hub('/sitemap.xml').rewrite).toContain('/_hub/sitemap.xml')
  })

  it('/ → 302 /uz/', () => {
    const r = hub('/')
    expect(r.status).toBe(302)
    expect(r.location).toBe('http://agents.localhost:3280/uz/')
  })

  it('openapi.json → 301 asosiy API', () => {
    const r = hub('/openapi.json')
    expect(r.status).toBe(301)
    expect(r.location).toBe('http://localhost:3280/api/v1/openapi.json')
  })

  it('lug‘at → 301 asosiy saytning lug‘atiga (nusxa bo‘lardi)', () => {
    expect(hub('/uz/glossary/')).toMatchObject({ status: 301, location: 'http://localhost:3280/uz/lugat/' })
    expect(hub('/ru/glossary/')).toMatchObject({ status: 301, location: 'http://localhost:3280/ru/slovar/' })
    expect(hub('/en/glossary/apr/')).toMatchObject({ status: 301, location: 'http://localhost:3280/en/glossary/apr/' })
  })

  it('tashkilot, dataset, hujjat detali → 301 asosiy sahifa', () => {
    expect(hub('/uz/banks/kapitalbank/')).toMatchObject({ status: 301, location: 'http://localhost:3280/uz/tashkilot/kapitalbank/' })
    expect(hub('/ru/payments/uzcard/')).toMatchObject({ status: 301, location: 'http://localhost:3280/ru/organizatsiya/uzcard/' })
    expect(hub('/en/datasets/bank-assets/')).toMatchObject({ status: 301, location: 'http://localhost:3280/en/data/bank-assets/' })
    expect(hub('/uz/regulations/some-doc/')).toMatchObject({ status: 301, location: 'http://localhost:3280/uz/hujjat/some-doc/' })
  })

  it('noma’lum yoki asosiy sayt yo‘li → 301 asosiy saytga, so‘rov saqlanadi', () => {
    expect(hub('/uz/banklar/?page=2')).toMatchObject({ status: 301, location: 'http://localhost:3280/uz/banklar/?page=2' })
    expect(hub('/uz/nimadir/')).toMatchObject({ status: 301, location: 'http://localhost:3280/uz/nimadir/' })
    expect(hub('/xx/')).toMatchObject({ status: 301, location: 'http://localhost:3280/xx/' })
    expect(hub('/rss.xml?x=1')).toMatchObject({ status: 301, location: 'http://localhost:3280/rss.xml?x=1' })
    expect(hub('/uz/research/a/b/')).toMatchObject({ status: 301, location: 'http://localhost:3280/uz/research/a/b/' })
  })

  it('statik fayllar o‘tkaziladi', () => {
    expect(hub('/assets/puls-logo.jpg')).toMatchObject({ status: 200, location: null, rewrite: null })
    expect(hub('/favicon.ico')).toMatchObject({ location: null, rewrite: null })
  })

  it('/_hub/ to‘g‘ridan-to‘g‘ri → 404 (ikkala hostda)', () => {
    for (const p of ['/_hub/uz/', '/_hub/uz/banks/', '/_hub/robots.txt', '/_hub/sitemap.xml']) {
      expect(hub(p).rewrite, `hub ${p}`).toContain('/uz/_/_/_')
      expect(main(p).rewrite, `main ${p}`).toContain('/uz/_/_/_')
    }
  })
})

describe('proxy on main host (o‘zgarmagan)', () => {
  it('mavjud yo‘llar avvalgidek', () => {
    for (const p of ['/uz/', '/uz/mavzular/', '/uz/banklar/maqola/', '/robots.txt', '/sitemap.xml', '/assets/x', '/favicon.ico']) {
      const r = main(p)
      expect(r.location, p).toBeNull()
      expect(r.rewrite, p).toBeNull()
    }
    // Ro‘yxatlarning 1-sahifasi ISR marshrutiga (proxy.ts 3-band).
    expect(main('/uz/banklar/').rewrite).toContain('/uz/banklar/_p/1/')
    expect(main('/ru/banki/').rewrite).toContain('/ru/banki/_p/1/')
    expect(main('/uz/banklar/?page=2').rewrite).toContain('/uz/banklar/_p/2/')
    expect(main('/xx/').rewrite).toContain('/uz/_/_/_/')
    // Hub bo‘lim nomlari asosiy saytda maxsus ma’noga ega emas.
    expect(main('/uz/datasets/').rewrite).toContain('/uz/_/_/_/')
  })
})

describe('thin-content rule', () => {
  it(`THIN_MIN = ${THIN_MIN}: kam yozuvli bo‘lim noindex`, () => {
    expect(THIN_MIN).toBe(3)
    expect(isThin(0)).toBe(true)
    expect(isThin(2)).toBe(true)
    expect(isThin(3)).toBe(false)
    expect(hubIndexable('banks', 2)).toBe(false)
    expect(hubIndexable('banks', 3)).toBe(true)
    expect(hubIndexable('home', 10)).toBe(true)
    expect(hubIndexable('home', 1)).toBe(false)
  })
  it('qidiruv hech qachon, “haqida” har doim indekslanadi', () => {
    expect(hubIndexable('search', 100)).toBe(false)
    expect(hubIndexable('about', 0)).toBe(true)
  })
})

describe('hub robots.txt', () => {
  it('o‘chiq: hammasi yopiq, sitemap yo‘q', () => {
    const txt = buildHubRobots({ hub: 'https://agents.pulsnotes.uz', indexingEnabled: false })
    expect(txt).toContain('User-agent: *\nDisallow: /')
    expect(txt).not.toContain('Sitemap:')
  })
  it('yoqiq: Allow va hub sitemap', () => {
    const txt = buildHubRobots({ hub: 'https://agents.pulsnotes.uz', indexingEnabled: true })
    expect(txt).toContain('User-agent: *\nAllow: /')
    expect(txt).not.toContain('Disallow')
    expect(txt).toContain('Sitemap: https://agents.pulsnotes.uz/sitemap.xml')
  })
})

describe('hub sitemap', () => {
  it('faqat indekslanadigan sahifalar, hreflang — indekslanadigan tillar orasida', () => {
    const pages: HubPageRef[] = [
      { locale: 'uz', section: 'banks', count: 4, lastmod: '2026-12-01T00:00:00Z' },
      { locale: 'ru', section: 'banks', count: 4 },
      { locale: 'en', section: 'banks', count: 2 },
      { locale: 'uz', section: 'regulations', count: 1 },
      { locale: 'uz', section: 'search', count: 50 },
      { locale: 'uz', section: 'about', count: 0 },
      { locale: 'uz', section: 'home', count: 12 },
    ]
    const urls = hubSitemapUrls(pages, 'https://agents.pulsnotes.uz')
    expect(urls.map((u) => u.loc)).toEqual(['https://agents.pulsnotes.uz/uz/banks/', 'https://agents.pulsnotes.uz/ru/banks/', 'https://agents.pulsnotes.uz/uz/about/', 'https://agents.pulsnotes.uz/uz/'])
    const banks = urls[0]!
    expect(banks.lastmod).toBe('2026-12-01T00:00:00Z')
    expect(banks.alternates.map((a) => a.hreflang)).toEqual(['uz', 'ru', 'x-default'])
    expect(urls[2]!.alternates).toEqual([])
  })
})

describe('absolute main-site links', () => {
  it('mainUrl va apiUrl asosiy saytga mutlaq', () => {
    expect(mainUrl('/uz/banklar/')).toBe('http://localhost:3280/uz/banklar/')
    expect(mainUrl('uz/')).toBe('http://localhost:3280/uz/')
    expect(mainUrl('https://cbu.uz/x')).toBe('https://cbu.uz/x')
    expect(mainUrl('/uz/', 'https://pulsnotes.uz')).toBe('https://pulsnotes.uz/uz/')
    expect(apiUrl('/entities/uzcard/', 'ru')).toBe('http://localhost:3280/api/v1/entities/uzcard/?lang=ru')
    expect(apiUrl('/openapi.json')).toBe('http://localhost:3280/api/v1/openapi.json')
  })
  it('hubDecision asosiy saytni parametrdan oladi', () => {
    expect(hubDecision('/uz/glossary/', '', 'https://pulsnotes.uz')).toEqual({ kind: 'redirect', location: 'https://pulsnotes.uz/uz/lugat/', status: 301 })
  })
})

describe('hub JSON-LD', () => {
  it('CollectionPage + ItemList, isPartOf asosiy WebSite', () => {
    const ld = hubCollectionLd({ url: 'https://agents.pulsnotes.uz/uz/banks/', name: 'Banklar', locale: 'uz', items: [{ name: 'A', url: 'https://pulsnotes.uz/uz/tashkilot/a/' }], websiteId: 'https://pulsnotes.uz/#website' })
    expect(ld['@type']).toBe('CollectionPage')
    expect(ld.isPartOf).toEqual({ '@id': 'https://pulsnotes.uz/#website' })
    expect(ld.mainEntity.itemListElement[0]).toMatchObject({ position: 1, url: 'https://pulsnotes.uz/uz/tashkilot/a/' })
  })
})
