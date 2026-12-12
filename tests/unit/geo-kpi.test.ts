import { describe, expect, it } from 'vitest'

import {
  aiCitationRate,
  aiReferralSessions,
  brandMentionRate,
  citationAccuracy,
  citationShare,
  contentFreshness,
  crawlStats,
  ctaStats,
  dailyTrends,
  filterAnalytics,
  filterQuery,
  filterRows,
  fmtRatio,
  joinRows,
  markdownFetchRate,
  median,
  parseFilters,
  qaStats,
  ratio,
  registryProgress,
  reviewQueue,
  scoreBucket,
  urlKey,
  type AnalyticsRow,
  type KpiPrompt,
  type KpiResponse,
  type KpiRun,
} from '../../src/lib/geo/kpi'

const P = 'https://pulsnotes.uz/uz/banklar/a/'
const prompts: KpiPrompt[] = [
  { id: 1, promptId: 'UZ-BANK-001', locale: 'uz', category: 'banks', entities: ['kapitalbank'], topics: ['kartalar'], targetUrls: [P], testGroup: 'control', status: 'approved' },
  { id: 2, promptId: 'EN-PAY-001', locale: 'en', category: 'payments', entities: [], topics: [], targetUrls: [], testGroup: 'treatment', status: 'draft' },
  { id: 3, promptId: 'RU-REG-001', locale: 'ru', category: 'regulation', entities: ['cbu'], topics: [], targetUrls: [], testGroup: 'control', status: 'retired' },
]
const runs: KpiRun[] = [
  { id: 10, platform: 'chatgpt', source: 'manual-ui', startedAt: '2026-12-10T06:00:00Z' },
  { id: 11, platform: 'perplexity', source: 'import', startedAt: '2026-12-11T06:00:00Z' },
]
const c = (url: string, isPuls: boolean, review = 'unchecked') => ({ url, isPuls, review })
const responses: KpiResponse[] = [
  { id: 100, run: 10, prompt: 1, status: 'valid', answeredAt: '2026-12-10T07:00:00Z', brandMentioned: true, citations: [c(P, true, 'correct'), c('https://kun.uz/x', false)] },
  { id: 101, run: 10, prompt: 2, status: 'valid', answeredAt: null, brandMentioned: false, citations: [c('https://gazeta.uz/y', false)] },
  { id: 102, run: 11, prompt: 3, status: 'refused', answeredAt: '2026-12-11T07:00:00Z', brandMentioned: true, citations: [c('https://pulsnotes.uz/ru/banki/b/', true)] },
  { id: 103, run: 11, prompt: 1, status: 'valid', answeredAt: '2026-12-11T08:00:00Z', brandMentioned: false, citations: [c(P, true, 'incorrect'), c('https://pulsnotes.uz/uz/x/', true)] },
]
const rows = joinRows(responses, prompts, runs)
const F = parseFilters({ from: '2026-12-01', to: '2026-12-31' }, '2026-12-12')

describe('ratio & format', () => {
  it('zero denominator → null (N/A), never 0%', () => {
    expect(ratio(0, 0)).toEqual({ value: null, numerator: 0, denominator: 0 })
    expect(fmtRatio(ratio(0, 0))).toBe('N/A')
    expect(fmtRatio(ratio(1, 3))).toBe('33.3%')
    expect(fmtRatio(ratio(0, 5))).toBe('0.0%')
  })
})

describe('benchmark KPIs', () => {
  it('AI citation rate counts valid responses with a Puls citation', () => {
    expect(aiCitationRate(rows)).toEqual({ value: 2 / 3, numerator: 2, denominator: 3 })
  })
  it('brand mention rate ignores non-valid responses', () => {
    expect(brandMentionRate(rows)).toEqual({ value: 1 / 3, numerator: 1, denominator: 3 })
  })
  it('citation share = Puls citations / all citations of valid responses', () => {
    expect(citationShare(rows)).toEqual({ value: 3 / 5, numerator: 3, denominator: 5 })
  })
  it('citation accuracy = correct / reviewed Puls citations', () => {
    expect(citationAccuracy(rows)).toEqual({ value: 0.5, numerator: 1, denominator: 2 })
  })
  it('all KPIs are N/A on empty input', () => {
    for (const fn of [aiCitationRate, brandMentionRate, citationShare, citationAccuracy]) expect(fn([]).value).toBeNull()
    const noReviews = joinRows([{ ...responses[1] }], prompts, runs)
    expect(citationAccuracy(noReviews).value).toBeNull()
    expect(citationShare(joinRows([{ ...responses[1], citations: [] }], prompts, runs)).value).toBeNull()
  })
  it('review queue lists unchecked Puls citations only', () => {
    const q = reviewQueue(rows)
    expect(q.map((x) => [x.responseId, x.url])).toEqual([
      [102, 'https://pulsnotes.uz/ru/banki/b/'],
      [103, 'https://pulsnotes.uz/uz/x/'],
    ])
  })
})

describe('filters', () => {
  it('parses and validates GET params with a 30-day default period', () => {
    const f = parseFilters({}, '2026-12-12')
    expect(f).toMatchObject({ from: '2026-11-13', to: '2026-12-12', lang: '', platform: '' })
    const g = parseFilters({ from: '2026-12-20', to: '2026-12-01', lang: 'EN', platform: 'evil', group: 'treatment', url: ['/uz/', 'x'] }, '2026-12-12')
    expect(g).toMatchObject({ from: '2026-12-01', to: '2026-12-20', lang: 'en', platform: '', group: 'treatment', url: '/uz/' })
    expect(parseFilters({ from: 'bad' }, '2026-12-12').from).toBe('2026-11-13')
  })
  it('query string omits empty values', () => {
    expect(filterQuery({ from: '2026-12-01', to: '2026-12-02', lang: 'en', platform: '' })).toBe('from=2026-12-01&to=2026-12-02&lang=en')
  })
  it('period uses answeredAt, falling back to run startedAt', () => {
    expect(filterRows(rows, { ...F, from: '2026-12-10', to: '2026-12-10' }).map((r) => r.response.id)).toEqual([100, 101])
  })
  it('lang / platform / entity / topic / group / url', () => {
    const ids = (f: Partial<typeof F>) => filterRows(rows, { ...F, ...f }).map((r) => r.response.id)
    expect(ids({ lang: 'en' })).toEqual([101])
    expect(ids({ platform: 'perplexity' })).toEqual([102, 103])
    expect(ids({ entity: 'kapitalbank' })).toEqual([100, 103])
    expect(ids({ topic: 'kartalar' })).toEqual([100, 103])
    expect(ids({ group: 'treatment' })).toEqual([101])
    expect(ids({ url: 'gazeta.uz' })).toEqual([101])
    expect(ids({ url: '/ru/banki/' })).toEqual([102])
    expect(ids({ lang: 'en', platform: 'perplexity' })).toEqual([])
  })
})

describe('registry progress', () => {
  it('is incomplete until 300 approved (100 per locale)', () => {
    const r = registryProgress(prompts)
    expect(r).toMatchObject({ approved: 1, draft: 1, retired: 1, target: 300, complete: false })
    const full = (['uz', 'ru', 'en'] as const).flatMap((locale) => Array.from({ length: 100 }, () => ({ locale, status: 'approved' })))
    expect(registryProgress(full).complete).toBe(true)
    const skewed = Array.from({ length: 300 }, () => ({ locale: 'uz', status: 'approved' }))
    expect(registryProgress(skewed).complete).toBe(false)
  })
})

describe('freshness', () => {
  it('observed days, censored never-cited articles, median', () => {
    const arts = [
      { url: '/uz/banklar/a/', publishedAt: '2026-12-01T00:00:00Z' },
      { url: '/uz/banklar/b/', publishedAt: '2026-12-01T00:00:00Z' },
      { url: '/uz/banklar/c/', publishedAt: '2026-12-05T00:00:00Z' },
      { url: '/uz/banklar/d/', publishedAt: null },
    ]
    const cites = [
      { url: 'https://pulsnotes.uz/uz/banklar/a', at: '2026-12-11T00:00:00Z' },
      { url: 'https://pulsnotes.uz/uz/banklar/a/', at: '2026-12-04T00:00:00Z' },
      { url: 'https://pulsnotes.uz/uz/banklar/c/?utm=1', at: '2026-12-03T00:00:00Z' }, // nashrdan oldin — hisobga olinmaydi
      { url: 'https://pulsnotes.uz/uz/banklar/d/', at: '2026-12-03T00:00:00Z' },
    ]
    const f = contentFreshness(arts, cites)
    expect(f.observed.map((o) => [o.url, o.days])).toEqual([['/uz/banklar/a/', 3]])
    expect(f.censored.map((x) => x.url)).toEqual(['/uz/banklar/b/', '/uz/banklar/c/', '/uz/banklar/d/'])
    expect(f.median).toBe(3)
    expect(contentFreshness([], []).median).toBeNull()
  })
  it('urlKey and median helpers', () => {
    expect(urlKey('https://www.pulsnotes.uz/uz/Banklar/a?x=1#h')).toBe('/uz/banklar/a/')
    expect(urlKey('/uz/a')).toBe('/uz/a/')
    expect(median([5, 1, 3])).toBe(3)
    expect(median([1, 2, 3, 4])).toBe(2.5)
  })
})

const an = (day: string, metric: string, dim1 = '', dim2 = '', dim3 = '', count = 1): AnalyticsRow => ({ day, metric, dim1, dim2, dim3, count })
const A: AnalyticsRow[] = [
  an('2026-12-10', 'landing', 'ai', 'chatgpt', 'uz', 3),
  an('2026-12-10', 'landing', 'ai', 'perplexity', 'en', 2),
  an('2026-12-10', 'landing', 'search', 'google', 'uz', 9),
  an('2026-12-10', 'markdown_fetch', '200', 'uz', '1', 4),
  an('2026-12-11', 'markdown_fetch', '304', 'en', '1', 1),
  an('2026-12-11', 'markdown_fetch', '404', 'uz', '', 5),
  an('2026-12-11', 'crawl', 'gptbot', 'verified', 'article:2xx', 6),
  an('2026-12-11', 'crawl', 'gptbot', 'unverified', 'article:2xx', 2),
  an('2026-12-11', 'crawl', 'claudebot', 'verified', 'markdown:304', 1),
  an('2026-12-11', 'cta_view', 'telegram-article', 'uz', '', 10),
  an('2026-12-11', 'cta_click', 'telegram-article', 'uz', '', 2),
  an('2026-12-12', 'cta_view', 'telegram-footer', 'en', '', 0),
  an('2026-11-01', 'landing', 'ai', 'chatgpt', 'uz', 50),
]

describe('site counters & crawl', () => {
  const inP = filterAnalytics(A, F)
  it('markdown fetch rate = (200+304)/all, N/A when none', () => {
    expect(markdownFetchRate(inP)).toEqual({ value: 0.5, numerator: 5, denominator: 10 })
    expect(markdownFetchRate([]).value).toBeNull()
  })
  it('AI referral sessions only channel=ai within period', () => {
    expect(aiReferralSessions(inP)).toBe(5)
    expect(aiReferralSessions(filterAnalytics(A, { ...F, lang: 'uz' }))).toBe(3)
    expect(aiReferralSessions(filterAnalytics(A, { ...F, platform: 'perplexity' }))).toBe(2)
  })
  it('lang filter uses the metric locale dimension', () => {
    expect(markdownFetchRate(filterAnalytics(A, { ...F, lang: 'en' }))).toMatchObject({ numerator: 1, denominator: 1 })
  })
  it('crawl: verified vs unverified kept apart', () => {
    const s = crawlStats(inP)
    expect(s.verified.total).toBe(7)
    expect(s.verified.byBot).toEqual([['gptbot', 6], ['claudebot', 1]])
    expect(s.verified.byPath).toEqual([['article', 6], ['markdown', 1]])
    expect(s.verified.byStatus).toEqual([['2xx', 6], ['304', 1]])
    expect(s.unverified).toEqual({ total: 2, byBot: [['gptbot', 2]] })
  })
  it('CTA: CTR N/A when no views', () => {
    const s = ctaStats(inP)
    expect(s.rows.map((r) => [r.placement, r.views, r.clicks, r.ctr.value])).toEqual([
      ['telegram-article', 10, 2, 0.2],
      ['telegram-footer', 0, 0, null],
    ])
    expect(s.total.ctr.value).toBeCloseTo(0.2)
  })
  it('daily trends newest first', () => {
    const t = dailyTrends(inP)
    expect(t.map((d) => d.day)).toEqual(['2026-12-12', '2026-12-11', '2026-12-10'])
    expect(t[1]).toMatchObject({ markdown: 6, markdownOk: 1, verifiedCrawls: 7, ctaViews: 10, ctaClicks: 2 })
    expect(t[2]).toMatchObject({ aiLanding: 5 })
    expect(t[0].ctr.value).toBeNull()
  })
})

describe('QA stats', () => {
  const audits = [
    { article: 1, locale: 'uz', result: 'blocked', autoSeo: 4, autoGeo: 5, createdAt: '2026-12-02T00:00:00Z' },
    { article: 1, locale: 'uz', result: 'pass', autoSeo: 8, autoGeo: 9.5, createdAt: '2026-12-03T00:00:00Z' },
    { article: 2, locale: 'uz', result: 'blocked', autoSeo: null, autoGeo: 6, createdAt: '2026-12-03T00:00:00Z' },
    { article: 2, locale: 'en', result: 'override', autoSeo: 7, autoGeo: 7, createdAt: '2026-10-03T00:00:00Z' },
  ]
  it('per language: attempts in period, pass rate, latest score buckets, blockers', () => {
    const [uz, ru, en] = qaStats(audits, F)
    expect(uz).toMatchObject({ attempts: 3, pass: 1, blocked: 2, latest: 2, latestBlocked: 1 })
    expect(uz.passRate.value).toBeCloseTo(1 / 3)
    expect(uz.seo).toMatchObject({ '7–8.5': 1, '—': 1 })
    expect(uz.geo).toMatchObject({ '9–10': 1, '5–6.5': 1 })
    expect(ru.passRate.value).toBeNull()
    expect(en).toMatchObject({ attempts: 0, latest: 1 })
    expect(qaStats(audits, { ...F, lang: 'en' })).toHaveLength(1)
  })
  it('score buckets', () => {
    expect([scoreBucket(0), scoreBucket(4.5), scoreBucket(5), scoreBucket(7), scoreBucket(9), scoreBucket(null)]).toEqual(['0–4.5', '0–4.5', '5–6.5', '7–8.5', '9–10', '—'])
  })
})
