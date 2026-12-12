import { readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

import type { DataSet } from '../../src/lib/data-core'
import { buildRobots, PUBLIC_EXCEPTIONS } from '../../src/lib/feeds'
import { API_ENDPOINTS, openApiDocument } from '../../src/lib/public-api/openapi'
import { MAX_LIMIT, MAX_QUERY_LENGTH, paginate, Params, parseId } from '../../src/lib/public-api/params'
import { clientKey, createRateLimiter, envLimit, rateHeaders } from '../../src/lib/public-api/rate-limit'
import { ApiError, error, errorFrom, MAX_BODY_BYTES, methodNotAllowed, ok, OPTIONS } from '../../src/lib/public-api/respond'
import {
  articleDetail,
  articleSummary,
  datasetDetail,
  entityDetail,
  observationOut,
  regulationDetail,
  regulationSummary,
} from '../../src/lib/public-api/serialize'
import { getArticleDictionary } from '../../src/lib/dict-article'
import { articleToMarkdown } from '../../src/lib/markdown'
import type { Article, Organization, Regulation } from '../../src/payload-types'

const SITE = 'https://pulsnotes.uz'
const u = (qs: string) => `https://pulsnotes.uz/api/v1/articles/${qs}`

const thrown = (fn: () => unknown): ApiError => {
  try {
    fn()
  } catch (e) {
    if (e instanceof ApiError) return e
    throw e
  }
  throw new Error('expected ApiError')
}

/** Tahririyat va ichki maydonlar: hech biri chiqishda bo‘lmasligi kerak. */
const SECRET = 'editor@puls.test'
const editorJunk = {
  editorialReview: { seoScore: 7, geoScore: 6, notes: 'ichki izoh', reviewedBy: { id: 9, email: SECRET, password: 'x', hash: 'h' } },
  createdBy: { id: 9, email: SECRET, role: 'editor' },
  approvedBy: { id: 9, email: SECRET },
  readiness: { uz: { overrideNote: 'override sababi', score: 3 } },
  overrideNote: 'override sababi',
  workflow: 'approved',
  publishException: { enabled: true, reason: 'ichki sabab' },
  intent: 'ichki intent',
  entitySuggestions: [{ matched: 'x' }],
}

const article = {
  id: 7,
  title: 'Markaziy bank stavkani saqladi',
  lead: 'Asosiy stavka 14% da qoldi.',
  slug: 'stavka',
  section: { id: 1, key: 'banks', name: 'Banklar' },
  format: 'news',
  authors: [{ id: 3, name: 'Ali Valiyev', slug: 'ali-valiyev', email: SECRET }],
  topics: [{ id: 4, name: 'Stavka', slug: 'stavka', excludedArticles: [1] }],
  organizations: [{ id: 5, name: 'Markaziy bank', slug: 'cbu', seoTitle: 'x', ownership: [] }],
  keyPoints: [{ text: 'Stavka 14%' }],
  facts: [
    { claim: 'Asosiy stavka', value: 14, unit: '%', currency: null, period: '2026-11', sourceUrl: 'https://cbu.uz/a', locator: 'p. 2', verified: true, checkedAt: '2026-11-01' },
    { claim: 'Tasdiqlanmagan', value: 1, verified: false, sourceUrl: 'https://x.test/' },
  ],
  sources: [
    { name: 'Markaziy bank', url: 'https://cbu.uz/a', publishedAt: '2026-11-20T10:00:00.000Z', checkedAt: '2026-11-21', ref: { id: 1, name: 'CBU', title: 'Press-reliz', url: 'https://cbu.uz/a', notes: 'ichki eslatma' } },
    { name: 'Bo‘sh', url: '' },
  ],
  correctionNote: 'Sana tuzatildi.',
  publishedAt: '2026-11-20T06:00:00.000Z',
  contentUpdatedAt: '2026-11-21T06:00:00.000Z',
  updatedAt: '2026-11-21T07:00:00.000Z',
  createdAt: '2026-11-20T05:00:00.000Z',
  liveLocales: ['uz'],
  _status: 'published',
  ...editorJunk,
} as unknown as Article

describe('params', () => {
  it('to‘g‘ri qiymatlar va standartlar', () => {
    const p = new Params(u('?lang=ru&page=2&limit=100&from=2026-01-01&to=2026-12-31'), ['lang', 'page', 'limit', 'from', 'to'])
    expect(p.lang()).toBe('ru')
    expect(p.pagination()).toEqual({ page: 2, limit: 100 })
    expect(p.dateRange()).toEqual({ from: '2026-01-01', to: '2026-12-31' })
    const d = new Params(u(''), ['lang', 'page', 'limit'])
    expect(d.lang()).toBe('uz')
    expect(d.pagination()).toEqual({ page: 1, limit: 20 })
  })

  it('noto‘g‘ri qiymatlar → 400', () => {
    expect(thrown(() => new Params(u('?lang=xx'), ['lang']).lang()).status).toBe(400)
    expect(thrown(() => new Params(u('?limit=500'), ['limit']).pagination()).message).toContain(String(MAX_LIMIT))
    expect(thrown(() => new Params(u('?limit=0'), ['limit']).pagination()).code).toBe('bad_request')
    expect(thrown(() => new Params(u('?page=0'), ['page']).pagination()).status).toBe(400)
    expect(thrown(() => new Params(u('?page=1.5'), ['page']).pagination()).status).toBe(400)
    expect(thrown(() => new Params(u('?from=2026-02-30'), ['from']).date('from')).status).toBe(400)
    expect(thrown(() => new Params(u('?from=20260101'), ['from']).date('from')).status).toBe(400)
    expect(thrown(() => new Params(u('?from=2026-05-01&to=2026-01-01'), ['from', 'to']).dateRange()).status).toBe(400)
    expect(thrown(() => new Params(u('?section=sport'), ['section']).oneOf('section', ['banks'])).status).toBe(400)
    expect(thrown(() => new Params(u('?q=a'), ['q']).text('q', { min: 2, max: 200, required: true })).status).toBe(400)
    expect(thrown(() => new Params(u(''), ['q']).text('q', { min: 2, max: 200, required: true })).message).toContain('Missing')
  })

  it('noma’lum va takrorlangan parametrlar → 400 (ruxsat etilganlar ro‘yxati bilan)', () => {
    const e = thrown(() => new Params(u('?foo=1&lang=uz'), ['lang', 'page']))
    expect(e.status).toBe(400)
    expect(e.details).toEqual({ unknown: ['foo'], allowed: ['lang', 'page'] })
    expect(thrown(() => new Params(u('?lang=uz&lang=ru'), ['lang'])).status).toBe(400)
    expect(new Params(u('?entity=a&entity=b,c'), ['entity'], ['entity']).slugList('entity')).toEqual(['a', 'b', 'c'])
  })

  it('so‘rov qatori 2000 belgidan uzun → 400', () => {
    expect(thrown(() => new Params(u('?q=' + 'a'.repeat(MAX_QUERY_LENGTH)), ['q'])).status).toBe(400)
  })

  it('ID va sahifalash', () => {
    expect(parseId('12', false)).toEqual({ id: 12 })
    expect(parseId('xalq', true)).toEqual({ slug: 'xalq' })
    expect(thrown(() => parseId('xalq', false)).status).toBe(400)
    expect(thrown(() => parseId('0', false)).status).toBe(400)
    expect(paginate([1, 2, 3, 4, 5], { page: 2, limit: 2 })).toEqual({ items: [3, 4], meta: { page: 2, limit: 2, total: 5, total_pages: 3 } })
  })
})

describe('respond', () => {
  it('xato shakli, sarlavhalar va no-store', async () => {
    const res = error(404, 'not_found', 'Yo‘q')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: { code: 'not_found', message: 'Yo‘q' } })
    expect(res.headers.get('content-type')).toBe('application/json; charset=utf-8')
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('access-control-allow-origin')).toBe('*')
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('x-api-version')).toBe('1')
    const bad = errorFrom(new ApiError(400, 'bad_request', 'x', { param: 'lang' }))
    expect(await bad.json()).toEqual({ error: { code: 'bad_request', message: 'x', details: { param: 'lang' } } })
    const internal = errorFrom(new Error('db password leaked'))
    expect(internal.status).toBe(500)
    expect(JSON.stringify(await internal.json())).not.toContain('password')
  })

  it('200: { data, meta }, kesh; 2 MB dan katta javob → 400', async () => {
    const res = ok([1], { page: 1 })
    expect(await res.json()).toEqual({ data: [1], meta: { page: 1 } })
    expect(res.headers.get('cache-control')).toBe('public, max-age=60, s-maxage=300, stale-while-revalidate=3600')
    const big = ok('x'.repeat(MAX_BODY_BYTES + 1))
    expect(big.status).toBe(400)
  })

  it('OPTIONS 204 + CORS, boshqa metodlar 405', async () => {
    const o = OPTIONS()
    expect(o.status).toBe(204)
    expect(o.headers.get('access-control-allow-methods')).toBe('GET, OPTIONS')
    expect(o.headers.get('access-control-allow-headers')).toBe('Content-Type')
    const m = methodNotAllowed()
    expect(m.status).toBe(405)
    expect(m.headers.get('allow')).toBe('GET, OPTIONS')
    expect((await m.json()).error.code).toBe('method_not_allowed')
  })
})

describe('rate limit', () => {
  it('oyna, qolgan, 429 va reset', () => {
    let t = 1_000_000
    const rl = createRateLimiter({ limit: 3, windowMs: 60_000, now: () => t })
    expect([1, 2, 3].map(() => rl.check('ip').allowed)).toEqual([true, true, true])
    const over = rl.check('ip')
    expect(over.allowed).toBe(false)
    expect(over.remaining).toBe(0)
    expect(rateHeaders(over)['Retry-After']).toBe('60')
    expect(rl.check('other').allowed).toBe(true)
    t += 30_000
    expect(rl.check('ip').retryAfter).toBe(30)
    t += 30_000
    const fresh = rl.check('ip')
    expect(fresh.allowed).toBe(true)
    expect(fresh.remaining).toBe(2)
    expect(rateHeaders(fresh)).not.toHaveProperty('Retry-After')
    expect(rateHeaders(fresh)['X-RateLimit-Limit']).toBe('3')
  })

  it('xarita cheklangan va tozalanadi', () => {
    let t = 0
    const rl = createRateLimiter({ limit: 5, windowMs: 1000, maxKeys: 100, now: () => t })
    for (let i = 0; i < 1000; i++) rl.check(`ip-${i}`)
    expect(rl.size()).toBeLessThanOrEqual(100)
    t += 5000
    rl.check('new')
    for (let i = 0; i < 150; i++) rl.check(`late-${i}`)
    expect(rl.size()).toBeLessThanOrEqual(100)
  })

  it('mijoz kaliti va env', () => {
    expect(clientKey(new Headers({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1', 'x-real-ip': '9.9.9.9' }))).toBe('1.2.3.4')
    expect(clientKey(new Headers({ 'x-real-ip': '9.9.9.9' }))).toBe('9.9.9.9')
    expect(clientKey(new Headers())).toBe('anon')
    expect(envLimit({})).toBe(120)
    expect(envLimit({ PUBLIC_API_RATE_LIMIT: '5000' })).toBe(5000)
    expect(envLimit({ PUBLIC_API_RATE_LIMIT: 'abc' })).toBe(120)
  })
})

describe('serializers', () => {
  const FORBIDDEN = /email|editorialReview|override|password|hash|reviewedBy|createdBy|approvedBy|readiness|workflow|publishException|ichki|"notes"/

  it('maqola: whitelist, tahririyat maydonlari yo‘q', () => {
    for (const out of [articleDetail(article, 'uz', SITE), articleSummary(article, 'uz', SITE)]) {
      expect(JSON.stringify(out)).not.toMatch(FORBIDDEN)
      expect(JSON.stringify(out)).not.toContain(SECRET)
    }
    const d = articleDetail(article, 'uz', SITE)
    expect(d).toMatchObject({
      id: 7,
      type: 'article',
      lang: 'uz',
      canonical_url: 'https://pulsnotes.uz/uz/banklar/stavka/',
      markdown_url: 'https://pulsnotes.uz/uz/banklar/stavka/',
      published_at: '2026-11-20T11:00:00+05:00',
      modified_at: '2026-11-21T11:00:00+05:00',
      updated_at: '2026-11-21T12:00:00+05:00',
      authors: [{ name: 'Ali Valiyev', url: 'https://pulsnotes.uz/uz/authors/ali-valiyev/' }],
      topics: [{ slug: 'stavka', name: 'Stavka', url: 'https://pulsnotes.uz/uz/mavzu/stavka/' }],
      entities: [{ id: 5, slug: 'cbu', name: 'Markaziy bank', url: 'https://pulsnotes.uz/uz/tashkilot/cbu/' }],
      key_points: ['Stavka 14%'],
      correction: { text: 'Sana tuzatildi.', date: '2026-11-21' },
    })
    expect(Object.keys(articleSummary(article, 'uz', SITE))).not.toContain('facts')
    expect(Object.keys(articleSummary(article, 'uz', SITE))).not.toContain('key_points')
  })

  it('faqat tasdiqlangan faktlar; Markdown bilan bir xil faktlar, manbalar va sanalar', () => {
    const d = articleDetail(article, 'uz', SITE)
    expect(d.facts).toEqual([{ label: 'Asosiy stavka', value: 14, unit: '%', currency: null, period: '2026-11', source_url: 'https://cbu.uz/a', locator: 'p. 2' }])
    expect(d.sources).toEqual([{ title: 'Press-reliz', url: 'https://cbu.uz/a', publisher: 'Markaziy bank', date: '2026-11-20' }])
    const md = articleToMarkdown(article, 'uz', { siteUrl: SITE })
    expect(md).not.toContain('Tasdiqlanmagan')
    expect(md).toContain('| Asosiy stavka | 14 | % |  | 2026-11 | https://cbu.uz/a |')
    expect(md).toContain(`Nashr qilingan: ${d.published_at}`)
    expect(md).toContain(`Yangilangan: ${d.modified_at}`)
  })

  it('muallifsiz maqola — tahririyat', () => {
    const d = articleSummary({ ...article, authors: [] } as Article, 'en', SITE)
    expect(d.authors).toEqual([{ name: getArticleDictionary('en').editorialLabel, url: 'https://pulsnotes.uz/en/authors/puls-tahririyati/' }])
  })

  it('tashkilot: faqat tasdiqlangan egalik, ichki maydonlar yo‘q', () => {
    const org = {
      id: 5,
      name: 'Xalq banki',
      slug: 'xalq',
      type: 'bank',
      brandName: 'Xalq',
      legalName: '“Xalq banki” ATB',
      aliases: [{ value: 'Halk bank' }],
      identifiers: { inn: '200833833', swift: 'POSTUZ22', cbuCode: null, lei: null },
      license: { number: '5', issuedAt: '2020-01-01T00:00:00.000Z', status: 'active', sourceRef: { id: 1, name: 'CBU', url: 'https://cbu.uz/r', notes: 'ichki' } },
      ownership: [
        { ownerName: 'Davlat', share: 100, verified: true },
        { ownerName: 'Taxmin', share: 50, verified: false },
      ],
      sources: [{ id: 2, name: 'CBU', title: 'Reyestr', url: 'https://cbu.uz/reg', notes: 'ichki eslatma', lastCheckedAt: '2026-01-01' }],
      seoTitle: 'x',
      updatedAt: '2026-11-01T00:00:00.000Z',
      ...editorJunk,
    } as unknown as Organization
    const out = entityDetail(org, 'uz', SITE)
    expect(JSON.stringify(out)).not.toMatch(FORBIDDEN)
    expect(out.ownership).toHaveLength(1)
    expect(out.ownership[0]).toMatchObject({ owner_name: 'Davlat', share: 100 })
    expect(out.identifiers).toEqual({ inn: '200833833', swift: 'POSTUZ22', cbu_code: null, lei: null })
    expect(out.license).toEqual({ number: '5', issued_at: '2020-01-01', status: 'active', source_url: 'https://cbu.uz/r' })
    expect(out.sources).toEqual([{ title: 'Reyestr', url: 'https://cbu.uz/reg', publisher: 'CBU', date: null }])
    expect(out.canonical_url).toBe('https://pulsnotes.uz/uz/tashkilot/xalq/')
  })

  it('kuzatuv: noma’lum qiymat null bo‘lib qoladi (0 emas)', () => {
    const base = { entity: { id: 1, slug: 'xalq', name: 'Xalq banki' }, period: '2024', unit: 'mlrd so‘m', currency: 'UZS', source: null, locator: null, note: null }
    expect(observationOut({ ...base, value: null }, SITE).value).toBeNull()
    expect(observationOut({ ...base, value: undefined }, SITE).value).toBeNull()
    expect(observationOut({ ...base, value: Number.NaN }, SITE).value).toBeNull()
    expect(observationOut({ ...base, value: 0 }, SITE).value).toBe(0)
    const src = observationOut({ ...base, value: 5, source: { id: 1, name: 'CBU', url: 'https://cbu.uz/x', notes: 'ichki' } as never, locator: 'jadval 3', note: 'Auditdan o‘tmagan' }, SITE)
    expect(src).toEqual({ entity: base.entity, period: '2024', value: 5, unit: 'mlrd so‘m', currency: 'UZS', source_url: 'https://cbu.uz/x', locator: 'jadval 3', note: 'Auditdan o‘tmagan' })
  })

  it('dataset: litsenziya, versiya (tasdiqlangan), CSV/JSON manzillari', () => {
    const ds = {
      id: 1,
      slug: 'bank-assets',
      name: 'Bank aktivlari',
      description: '',
      unit: 'mlrd so‘m',
      currency: 'UZS',
      periodType: 'year',
      standard: 'MHXS',
      years: ['2023', '2024'],
      series: [{ slug: 'xalq', name: 'Xalq banki', color: '#000', values: [1, Number.NaN] }],
      method: '',
      isSample: false,
      doc: null,
      articleIds: [],
      updatedAt: '2026-11-01T00:00:00.000Z',
      seoTitle: null,
      seoDescription: null,
      version: 2,
      license: 'cc-by-4.0',
    } satisfies DataSet
    const out = datasetDetail(ds, { id: 9, version: 2, status: 'approved', approvedAt: '2026-11-02T00:00:00.000Z' }, 'en', SITE, SITE)
    expect(out).toMatchObject({ license: 'cc-by-4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/', current_version: { id: 9, number: 2, published_at: '2026-11-02T05:00:00+05:00' }, frequency: 'year', currency: 'UZS' })
    expect(out.csv_url).toBe('https://pulsnotes.uz/en/data/bank-assets/bank-assets.csv')
    expect(datasetDetail(ds, { id: 9, version: 3, status: 'draft', approvedAt: null }, 'en', SITE, SITE).current_version).toBeNull()
  })

  it('hujjat: maydonlar va legal_force', () => {
    const r = {
      id: 3,
      title: 'Nizom',
      slug: 'nizom',
      docType: 'regulation',
      status: 'in-force',
      officialId: '123',
      issuer: { id: 5, name: 'Markaziy bank', slug: 'cbu' },
      adoptedAt: '2025-01-01T00:00:00.000Z',
      originalUrl: 'https://lex.uz/1',
      summary: 'Qisqa',
      sections: [{ anchor: 'scope', title: 'Doira', text: 'Matn' }],
      legacyKey: 'organizations:1:documents:x',
      updatedAt: '2026-01-01T00:00:00.000Z',
      _status: 'published',
      ...editorJunk,
    } as unknown as Regulation
    const s = regulationSummary(r, 'ru', SITE)
    expect(s).toMatchObject({ doc_type: 'regulation', status: 'in-force', legal_force: 'InForce', number: '123', adopted_at: '2025-01-01', source_url: 'https://lex.uz/1', canonical_url: 'https://pulsnotes.uz/ru/dokument/nizom/' })
    const d = regulationDetail(r, 'ru', SITE)
    expect(JSON.stringify(d)).not.toMatch(/legacyKey|organizations:1|email|editorialReview|override/)
    expect(d.sections).toEqual([{ anchor: 'scope', title: 'Doira', text: 'Matn' }])
  })
})

describe('openapi', () => {
  /** src/app/(public-api)/api/v1/**\/route.ts → /api/v1/... yo‘llari. */
  function routePaths(): string[] {
    const root = join(__dirname, '../../src/app/(public-api)/api/v1')
    const out: string[] = []
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = join(dir, name)
        if (statSync(full).isDirectory()) walk(full)
        else if (name === 'route.ts') {
          const rel = relative(root, dir).split(sep).filter(Boolean).map((s) => s.replace(/^\[(.+)\]$/, '{$1}'))
          const path = '/api/v1/' + rel.join('/')
          out.push(rel.at(-1)?.includes('.') ? path : rel.length ? path + '/' : path)
        }
      }
    }
    walk(root)
    return out.sort()
  }

  it('har marshrut OpenAPI va indeksda bor (va aksincha)', () => {
    const doc = openApiDocument(SITE)
    const routes = routePaths()
    expect(routes.length).toBe(12)
    expect(Object.keys(doc.paths).sort()).toEqual(routes)
    expect(API_ENDPOINTS.map((e) => e.path).sort()).toEqual(routes)
    expect(doc.openapi).toBe('3.1.0')
    for (const [path, item] of Object.entries(doc.paths)) {
      const responses = (item as { get: { responses: Record<string, unknown> } }).get.responses
      for (const code of ['200', '405', '429', '500']) expect(responses, `${path} ${code}`).toHaveProperty(code)
      if (path.includes('{id}')) expect(responses).toHaveProperty('404')
    }
    // $ref’lar hal qilinadi.
    const refs = [...JSON.stringify(doc).matchAll(/"\$ref":"#\/components\/(\w+)\/(\w+)"/g)]
    for (const [, kind, name] of refs) expect((doc.components as Record<string, Record<string, unknown>>)[kind!], `${kind}/${name}`).toHaveProperty(name!)
  })
})

describe('robots', () => {
  it('indekslash yoqilganda Allow: /api/v1/ (Disallow: /api/ dan oldin), o‘chiq bo‘lsa Disallow: /', () => {
    expect(PUBLIC_EXCEPTIONS).toContain('/api/v1/')
    const on = buildRobots({ site: SITE, indexingEnabled: true, crawlers: null })
    expect(on).toContain('Allow: /api/v1/\nDisallow: /admin\nDisallow: /api/\n')
    const off = buildRobots({ site: SITE, indexingEnabled: false, crawlers: null })
    expect(off).toContain('User-agent: *\nDisallow: /\n')
    expect(off).not.toContain('/api/v1/')
  })
})
