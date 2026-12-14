import { describe, expect, it } from 'vitest'

import { countsForEvent, isBotUserAgent, isSameOrigin, parseCollectBody } from '../../src/lib/analytics/collect'
import { scanLog } from '../../src/lib/analytics/crawl-import'
import { botOf, createVerifier, extractPrefixes, foldCrawl, parseCaddyJsonLine, tallyHit, type CrawlTally, type VerifyDeps } from '../../src/lib/analytics/crawlers'
import { apiStatusClass, crawlStatusClass, rowKey, tashkentDay } from '../../src/lib/analytics/metrics'
import { pageTypeOf, pathGroupOf } from '../../src/lib/analytics/page-type'
import { classifyReferrer, knownUtmSource } from '../../src/lib/analytics/referrer'
import { endpointOf } from '../../src/lib/public-api/handler'

const SITE = 'pulsnotes.uz'
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const GOOGLEBOT = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/131.0.6778.204 Safari/537.36'
const GPTBOT = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot'

function caddyLine(o: { ts?: number; ip: string; ua: string; uri: string; status?: number; accept?: string }) {
  return JSON.stringify({
    level: 'info',
    ts: o.ts ?? 1765486800.123, // 2025-12-11T21:00:00Z → Toshkentda 2025-12-12
    logger: 'http.log.access.log0',
    msg: 'handled request',
    request: {
      remote_ip: o.ip,
      remote_port: '51234',
      client_ip: o.ip,
      proto: 'HTTP/2.0',
      method: 'GET',
      host: 'pulsnotes.uz',
      uri: o.uri,
      headers: { 'User-Agent': [o.ua], Accept: [o.accept ?? 'text/html'], 'Accept-Encoding': ['gzip'] },
      tls: { resumed: false, version: 772, cipher_suite: 4865, proto: 'h2', server_name: 'pulsnotes.uz' },
    },
    bytes_read: 0,
    user_id: '',
    duration: 0.012,
    size: 5120,
    status: o.status ?? 200,
    resp_headers: { 'Content-Type': ['text/html; charset=utf-8'] },
  })
}

describe('classifyReferrer', () => {
  it.each([
    ['chatgpt.com', 'ai', 'chatgpt'],
    ['chat.openai.com', 'ai', 'chatgpt'],
    ['www.perplexity.ai', 'ai', 'perplexity'],
    ['gemini.google.com', 'ai', 'gemini'],
    ['copilot.microsoft.com', 'ai', 'copilot'],
    ['claude.ai', 'ai', 'claude'],
    ['www.google.com', 'search', 'google'],
    ['google.co.uz', 'search', 'google'],
    ['www.bing.com', 'search', 'bing'],
    ['yandex.ru', 'search', 'yandex'],
    ['yandex.uz', 'search', 'yandex'],
    ['t.me', 'social', 'telegram'],
    ['web.telegram.org', 'social', 'telegram'],
    ['l.facebook.com', 'social', 'facebook'],
    ['example.org', 'other', 'unknown'],
  ])('%s → %s/%s', (host, channel, source) => {
    expect(classifyReferrer(host, SITE)).toEqual({ channel, source })
  })
  it('referrer yo‘q → direct; o‘z sayti → internal (landing emas)', () => {
    expect(classifyReferrer('', SITE)).toEqual({ channel: 'direct', source: 'direct' })
    expect(classifyReferrer('www.pulsnotes.uz', SITE)).toEqual({ channel: 'internal', source: 'internal' })
    expect(classifyReferrer('localhost:3270', ['localhost:3270'])).toEqual({ channel: 'internal', source: 'internal' })
  })
  it('utm_source=chatgpt.com referrer’siz ham AI deb belgilanadi', () => {
    expect(knownUtmSource('chatgpt.com')).toBe('chatgpt.com')
    expect(knownUtmSource('newsletter')).toBeNull()
    expect(classifyReferrer('', SITE, 'chatgpt.com')).toEqual({ channel: 'ai', source: 'chatgpt' })
    expect(classifyReferrer('', SITE, 'perplexity')).toEqual({ channel: 'ai', source: 'perplexity' })
    expect(classifyReferrer('', SITE, 'newsletter')).toEqual({ channel: 'direct', source: 'direct' })
  })
})

describe('pageTypeOf / pathGroupOf', () => {
  it.each([
    ['/uz/', 'home'],
    ['/ru/', 'home'],
    ['/uz/banklar/', 'section'],
    ['/uz/banklar/some-slug/', 'article'],
    ['/en/payments/x/', 'article'],
    ['/uz/mavzu/kartalar/', 'topic'],
    ['/ru/data/', 'data'],
    ['/en/search/?q=x', 'search'],
    ['/uz/dayjest/tongi/', 'digest'],
    ['/uz/nomalum/', 'other'],
    ['/admin/', 'other'],
    ['/', 'other'],
  ])('%s → %s', (p, t) => expect(pageTypeOf(p)).toBe(t))
  it('crawl yo‘l guruhlari', () => {
    expect(pathGroupOf('/api/v1/articles/')).toBe('api')
    expect(pathGroupOf('/_next/static/chunks/a.js')).toBe('static')
    expect(pathGroupOf('/assets/logo.png')).toBe('static')
    expect(pathGroupOf('/robots.txt')).toBe('other')
    expect(pathGroupOf('/uz/banklar/x/', { accept: 'text/markdown' })).toBe('markdown')
    expect(pathGroupOf('/uz/banklar/x/', { accept: 'text/html' })).toBe('article')
  })
})

describe('collect payload', () => {
  it('to‘g‘ri hodisalar', () => {
    expect(parseCollectBody('{"e":"pv","l":"uz","p":"/uz/","r":"chatgpt.com"}')).toEqual({ e: 'pv', l: 'uz', p: '/uz/', r: 'chatgpt.com' })
    expect(parseCollectBody('{"e":"pv","l":"ru","p":"/ru/","r":""}')).toEqual({ e: 'pv', l: 'ru', p: '/ru/', r: '' })
    expect(parseCollectBody('{"e":"cta_click","l":"en","p":"/en/","k":"top_banner"}')).toBeTruthy()
    expect(parseCollectBody('{"e":"rec_click","l":"uz","p":"/uz/banklar/x/","a":"12"}')).toBeTruthy()
  })
  it.each([
    '',
    'not json',
    '[]',
    '{"e":"pv","l":"de","p":"/"}',
    '{"e":"click","l":"uz","p":"/uz/"}',
    '{"e":"pv","l":"uz","p":"https://x.com/"}',
    '{"e":"pv","l":"uz","p":"/uz/","ip":"1.2.3.4"}',
    '{"e":"pv","l":"uz","p":"/uz/","r":"https://chatgpt.com/c/abc"}',
    '{"e":"cta_view","l":"uz","p":"/uz/"}',
    '{"e":"cta_view","l":"uz","p":"/uz/","k":"<script>"}',
    '{"e":"rec_click","l":"uz","p":"/uz/","a":"abc"}',
    '{"e":"cta_click","l":"uz","p":"/uz/","k":"x","r":"t.me"}',
    JSON.stringify({ e: 'pv', l: 'uz', p: '/' + 'a'.repeat(2100) }),
  ])('rad etiladi: %s', (raw) => expect(parseCollectBody(raw)).toBeNull())

  it('hodisa → hisoblagichlar; self-referral landing emas', () => {
    const ev = parseCollectBody('{"e":"pv","l":"uz","p":"/uz/banklar/x/","r":"chatgpt.com","a":"7"}')!
    expect(countsForEvent(ev, [SITE])).toEqual([
      { metric: 'pageview', dims: ['uz', 'article', '7'] },
      { metric: 'landing', dims: ['ai', 'chatgpt', 'uz'] },
      { metric: 'article_landing', dims: ['7', 'ai:chatgpt', 'uz'] },
    ])
    const self = parseCollectBody('{"e":"pv","l":"uz","p":"/uz/","r":"pulsnotes.uz"}')!
    expect(countsForEvent(self, [SITE]).map((c) => c.metric)).toEqual(['pageview'])
    const later = parseCollectBody('{"e":"pv","l":"uz","p":"/uz/"}')!
    expect(countsForEvent(later, [SITE]).map((c) => c.metric)).toEqual(['pageview'])
    const direct = parseCollectBody('{"e":"pv","l":"en","p":"/en/","r":""}')!
    expect(countsForEvent(direct, [SITE])[1]).toEqual({ metric: 'landing', dims: ['direct', 'direct', 'en'] })
  })

  it('maqola statistikasi: manba, CTA, ulashish, oxirigacha o‘qish', () => {
    const land = parseCollectBody('{"e":"pv","l":"ru","p":"/ru/banki/x/","r":"t.me","a":"9"}')!
    expect(countsForEvent(land, [SITE])).toEqual([
      { metric: 'pageview', dims: ['ru', 'article', '9'] },
      { metric: 'landing', dims: ['social', 'telegram', 'ru'] },
      { metric: 'article_landing', dims: ['9', 'social:telegram', 'ru'] },
    ])
    const cta = parseCollectBody('{"e":"cta_click","l":"uz","p":"/uz/banklar/x/","k":"article_rail","a":"9"}')!
    expect(countsForEvent(cta, [SITE])).toEqual([
      { metric: 'cta_click', dims: ['article_rail', 'uz', ''] },
      { metric: 'article_cta_click', dims: ['9', 'article_rail', 'uz'] },
    ])
    const view = parseCollectBody('{"e":"cta_view","l":"en","p":"/en/banks/x/","k":"article_end","a":"9"}')!
    expect(countsForEvent(view, [SITE])[1]).toEqual({ metric: 'article_cta_view', dims: ['9', 'article_end', 'en'] })
    const share = parseCollectBody('{"e":"share","l":"uz","p":"/uz/banklar/x/","k":"linkedin","a":"9"}')!
    expect(countsForEvent(share, [SITE])).toEqual([{ metric: 'share_click', dims: ['9', 'linkedin', 'uz'] }])
    const read = parseCollectBody('{"e":"read","l":"uz","p":"/uz/banklar/x/","a":"9"}')!
    expect(countsForEvent(read, [SITE])).toEqual([{ metric: 'read_complete', dims: ['9', 'uz', ''] }])
  })

  it('maqola ID faqat maqola sahifasida hisobga olinadi', () => {
    const homeCta = parseCollectBody('{"e":"cta_click","l":"uz","p":"/uz/","k":"top_banner","a":"9"}')!
    expect(countsForEvent(homeCta, [SITE]).map((c) => c.metric)).toEqual(['cta_click'])
    const homeLand = parseCollectBody('{"e":"pv","l":"uz","p":"/uz/","r":"google.com","a":"9"}')!
    expect(countsForEvent(homeLand, [SITE]).map((c) => c.metric)).toEqual(['pageview', 'landing'])
    expect(countsForEvent(parseCollectBody('{"e":"share","l":"uz","p":"/uz/","k":"copy","a":"9"}')!, [SITE])).toEqual([])
    expect(countsForEvent(parseCollectBody('{"e":"read","l":"uz","p":"/uz/","a":"9"}')!, [SITE])).toEqual([])
    const self = parseCollectBody('{"e":"pv","l":"uz","p":"/uz/banklar/x/","r":"pulsnotes.uz","a":"9"}')!
    expect(countsForEvent(self, [SITE]).map((c) => c.metric)).toEqual(['pageview'])
  })

  it.each([
    '{"e":"share","l":"uz","p":"/uz/banklar/x/","k":"linkedin"}',
    '{"e":"share","l":"uz","p":"/uz/banklar/x/","k":"facebook","a":"9"}',
    '{"e":"share","l":"uz","p":"/uz/banklar/x/","a":"9"}',
    '{"e":"read","l":"uz","p":"/uz/banklar/x/"}',
    '{"e":"read","l":"uz","p":"/uz/banklar/x/","a":"9","k":"x"}',
    '{"e":"read","l":"uz","p":"/uz/banklar/x/","a":"9","r":"t.me"}',
  ])('yangi hodisa rad etiladi: %s', (raw) => expect(parseCollectBody(raw)).toBeNull())

  it('same-origin', () => {
    expect(isSameOrigin(new Headers({ origin: 'https://pulsnotes.uz', 'sec-fetch-site': 'same-origin' }), [SITE])).toBe(true)
    expect(isSameOrigin(new Headers({}), [SITE])).toBe(true)
    expect(isSameOrigin(new Headers({ origin: 'https://evil.example' }), [SITE])).toBe(false)
    expect(isSameOrigin(new Headers({ 'sec-fetch-site': 'cross-site' }), [SITE])).toBe(false)
    expect(isSameOrigin(new Headers({ origin: 'null' }), [SITE])).toBe(false)
  })

  it('bot User-Agent', () => {
    expect(isBotUserAgent(CHROME)).toBe(false)
    expect(isBotUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')).toBe(false)
    for (const ua of [GOOGLEBOT, GPTBOT, 'curl/8.5.0', 'python-requests/2.32', '', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0 Safari/537.36'])
      expect(isBotUserAgent(ua)).toBe(true)
  })
})

describe('crawlers', () => {
  it('botOf', () => {
    expect(botOf(GOOGLEBOT)).toBe('googlebot')
    expect(botOf('Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)')).toBe('bingbot')
    expect(botOf('Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)')).toBe('yandexbot')
    expect(botOf(GPTBOT)).toBe('gptbot')
    expect(botOf('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot')).toBe('oai-searchbot')
    expect(botOf('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot')).toBe('chatgpt-user')
    expect(botOf('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)')).toBe('claudebot')
    expect(botOf('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)')).toBe('perplexitybot')
    expect(botOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)')).toBe('applebot')
    expect(botOf('SemrushBot/7~bl')).toBe('other-bot')
    expect(botOf(CHROME)).toBeNull()
  })

  it('parseCaddyJsonLine', () => {
    const hit = parseCaddyJsonLine(caddyLine({ ip: '66.249.66.1', ua: GOOGLEBOT, uri: '/uz/banklar/x/?utm=1', status: 304 }))!
    expect(hit).toMatchObject({ ip: '66.249.66.1', ua: GOOGLEBOT, path: '/uz/banklar/x/', status: 304, host: 'pulsnotes.uz', accept: 'text/html' })
    expect(hit.ts.toISOString()).toBe('2025-12-11T21:00:00.123Z')
    // docker compose logs prefiksi bilan ham
    expect(parseCaddyJsonLine('caddy-1  | ' + caddyLine({ ip: '1.2.3.4', ua: CHROME, uri: '/' }))?.ip).toBe('1.2.3.4')
    expect(parseCaddyJsonLine('{"level":"info","ts":1,"msg":"server running"}')).toBeNull()
    expect(parseCaddyJsonLine('garbage')).toBeNull()
  })

  it('parseCaddyJsonLine: Traefik ortidagi edge (Caddy 2.10) — client_ip X-Forwarded-For dan', () => {
    // deploy/Caddyfile.traefik bilan lokal olingan haqiqiy qator (remote_ip = Traefik, client_ip = bot).
    const line = '{"level":"info","ts":1797256600.5,"logger":"http.log.access.log0","msg":"handled request","request":{"remote_ip":"127.0.0.1","remote_port":"59188","client_ip":"20.171.207.1","proto":"HTTP/1.1","method":"GET","host":"127.0.0.1:8089","uri":"/uz/banklar/test/?x=1","headers":{"Accept":["*/*"],"User-Agent":["Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)"],"X-Forwarded-For":["20.171.207.1"],"Cookie":["REDACTED"]}},"bytes_read":0,"user_id":"","duration":0.009310191,"size":335,"status":404,"resp_headers":{"Server":["SimpleHTTP/0.6 Python/3.13.18"],"Date":["Mon, 14 Dec 2026 13:56:31 GMT"],"Content-Type":["text/html;charset=utf-8"],"Content-Length":["335"],"Via":["1.0 Caddy"],"Vary":["Accept"]}}'
    const hit = parseCaddyJsonLine(line)!
    expect(hit).toMatchObject({ ip: '20.171.207.1', path: '/uz/banklar/test/', status: 404 })
    expect(botOf(hit.ua)).toBe('gptbot')
    expect(line).not.toContain('secret=1')
  })

  it('statuslar', () => {
    expect(crawlStatusClass(200)).toBe('2xx')
    expect(crawlStatusClass(301)).toBe('3xx')
    expect(crawlStatusClass(304)).toBe('304')
    expect(crawlStatusClass(404)).toBe('404')
    expect(crawlStatusClass(503)).toBe('5xx')
    expect(apiStatusClass(200)).toBe('2xx')
    expect(apiStatusClass(429)).toBe('429')
    expect(apiStatusClass(400)).toBe('4xx')
    expect(apiStatusClass(500)).toBe('5xx')
    expect(endpointOf('http://x/api/v1/articles/?q=1')).toBe('articles')
    expect(endpointOf('http://x/api/v1/entities/open-bank/')).toBe('entities')
    expect(endpointOf('http://x/api/v1/')).toBe('index')
  })

  function fakeDeps(over: Partial<VerifyDeps> = {}): VerifyDeps & { calls: string[] } {
    const calls: string[] = []
    return {
      calls,
      reverse: async (ip) => (calls.push('rev ' + ip), ip === '66.249.66.1' ? ['crawl-66-249-66-1.googlebot.com.'] : ip === '6.6.6.6' ? ['crawl-fake.googlebot.com'] : ip === '7.7.7.7' ? ['evil.example.com'] : []),
      resolve: async (host) => (calls.push('res ' + host), host === 'crawl-66-249-66-1.googlebot.com' ? ['66.249.66.1'] : host === 'crawl-fake.googlebot.com' ? ['66.249.66.99'] : []),
      ipRanges: async (bot) => (bot === 'gptbot' ? extractPrefixes({ creationTime: 'x', prefixes: [{ ipv4Prefix: '20.171.206.0/24' }, { ipv6Prefix: '2603:1030::/32' }] }) : null),
      ...over,
    }
  }

  it('verification: faqat forward-confirmed moslik verified', async () => {
    const deps = fakeDeps()
    const v = createVerifier(deps)
    expect(await v.verify('googlebot', '66.249.66.1')).toBe(true)
    expect(await v.verify('googlebot', '6.6.6.6')).toBe(false) // PTR mos, lekin forward boshqa IP
    expect(await v.verify('googlebot', '7.7.7.7')).toBe(false) // begona domen
    expect(await v.verify('googlebot', '8.8.4.4')).toBe(false) // PTR yo‘q
    expect(await v.verify('gptbot', '20.171.206.5')).toBe(true)
    expect(await v.verify('gptbot', '2603:1030::1')).toBe(true)
    expect(await v.verify('gptbot', '1.2.3.4')).toBe(false)
    expect(await v.verify('perplexitybot', '1.2.3.4')).toBe(false) // ro‘yxat olinmadi
    expect(await v.verify('other-bot', '66.249.66.1')).toBe(false)
    expect(await v.verify('googlebot', 'not-an-ip')).toBe(false)
    // kesh: qayta so‘rov DNS’ga bormaydi
    const n = deps.calls.length
    await v.verify('googlebot', '66.249.66.1')
    expect(deps.calls.length).toBe(n)
    expect(v.listStatus()).toMatchObject({ gptbot: 'ok', perplexitybot: 'unavailable' })
  })

  it('verification: xato va timeout → unverified', async () => {
    const v = createVerifier({
      reverse: async () => {
        throw new Error('ENOTFOUND')
      },
      resolve: async () => [],
      ipRanges: () => new Promise(() => undefined),
      timeoutMs: 20,
    })
    expect(await v.verify('googlebot', '66.249.66.1')).toBe(false)
    expect(await v.verify('gptbot', '20.171.206.5')).toBe(false)
    const slow = createVerifier({ reverse: () => new Promise(() => undefined), resolve: async () => [], ipRanges: async () => null, timeoutMs: 20 })
    expect(await slow.verify('bingbot', '157.55.39.1')).toBe(false)
  })

  it('agregatsiya: kalitlar, brauzer e’tiborsiz, natijada IP/UA yo‘q', async () => {
    const lines = [
      caddyLine({ ip: '6.6.6.6', ua: GOOGLEBOT, uri: '/uz/banklar/x/' }),
      caddyLine({ ip: '6.6.6.6', ua: GOOGLEBOT, uri: '/uz/banklar/y/' }),
      caddyLine({ ip: '66.249.66.1', ua: GOOGLEBOT, uri: '/uz/' }),
      caddyLine({ ip: '20.171.206.5', ua: GPTBOT, uri: '/uz/banklar/x/', accept: 'text/markdown' }),
      caddyLine({ ip: '20.171.206.5', ua: GPTBOT, uri: '/api/v1/articles/', status: 429 }),
      caddyLine({ ip: '10.0.0.1', ua: CHROME, uri: '/uz/' }),
      'not json',
    ]
    const tally: CrawlTally = new Map()
    const scan = await scanLog(new Blob([lines.join('\n') + '\n']).stream(), tally)
    expect(scan).toMatchObject({ lines: 7, skipped: 1, botHits: 5, from: '2025-12-12', to: '2025-12-12' })
    expect(scan.sha256).toMatch(/^[0-9a-f]{64}$/)
    const rows = await foldCrawl(tally, createVerifier(fakeDeps()).verify)
    const byKey = Object.fromEntries(rows.map((r) => [`${r.dim1}|${r.dim2}|${r.dim3}`, r.count]))
    expect(byKey).toEqual({
      'googlebot|unverified|article:2xx': 2,
      'googlebot|verified|home:2xx': 1,
      'gptbot|verified|markdown:2xx': 1,
      'gptbot|verified|api:429': 1,
    })
    expect(rows.every((r) => r.day === '2025-12-12' && r.metric === 'crawl')).toBe(true)
    const dump = JSON.stringify(rows)
    for (const s of ['6.6.6.6', '66.249.66.1', '20.171.206.5', '10.0.0.1', 'Mozilla', 'Googlebot/2.1', 'GPTBot/1.2']) expect(dump).not.toContain(s)
    expect(rowKey(rows[0]!)).toContain('crawl')
    expect(tallyHit(new Map(), parseCaddyJsonLine(caddyLine({ ip: '1.1.1.1', ua: CHROME, uri: '/' }))!)).toBe(false)
  })

  it('Toshkent kuni', () => {
    expect(tashkentDay(new Date('2026-12-01T19:30:00Z'))).toBe('2026-12-02')
    expect(tashkentDay(new Date('2026-12-01T18:59:59Z'))).toBe('2026-12-01')
  })
})
