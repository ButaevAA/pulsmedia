import { describe, expect, it } from 'vitest'

import { niceMax } from '../../src/components/admin/stats/DailyChart'
import { parseCsv, toCsv } from '../../src/lib/geo/csv'
import {
  buildRow,
  channelTotal,
  emptyAgg,
  fillDays,
  fmtInt,
  fmtRatio,
  foldArticles,
  hasData,
  isDay,
  normalizeRow,
  parseStatsFilters,
  ratio,
  readBaseFrom,
  sortRows,
  sourceLabel,
  STATS_CSV_HEADER,
  statsCsvRows,
  statsQuery,
  sumAggs,
  topSource,
  type AggRow,
  type ArticleInfo,
  type SinceMap,
  type StatsRow,
} from '../../src/lib/stats/core'

const TODAY = '2026-12-13'

describe('parseStatsFilters', () => {
  it('standart: 30 kun, bugun bilan tugaydi, barcha tillar, ko‘rishlar bo‘yicha kamayish', () => {
    expect(parseStatsFilters({}, TODAY)).toEqual({ period: '30', from: '2026-11-14', to: TODAY, locale: 'all', section: '', author: '', sort: 'views', dir: 'desc' })
  })
  it.each([
    ['7', '2026-12-07'],
    ['30', '2026-11-14'],
    ['90', '2026-09-15'],
  ])('period=%s → from %s', (period, from) => {
    const f = parseStatsFilters({ period }, TODAY)
    expect(f).toMatchObject({ period, from, to: TODAY })
  })
  it('preset period from/to ni e’tiborsiz qoldiradi', () => {
    expect(parseStatsFilters({ period: '7', from: '2026-01-01', to: '2026-01-31' }, TODAY)).toMatchObject({ period: '7', from: '2026-12-07', to: TODAY })
  })
  it('ixtiyoriy oraliq: custom yoki period’siz from/to; teskari tartib almashtiriladi', () => {
    expect(parseStatsFilters({ period: 'custom', from: '2026-12-01', to: '2026-12-05' }, TODAY)).toMatchObject({ period: 'custom', from: '2026-12-01', to: '2026-12-05' })
    expect(parseStatsFilters({ from: '2026-12-05', to: '2026-12-01' }, TODAY)).toMatchObject({ period: 'custom', from: '2026-12-01', to: '2026-12-05' })
    expect(parseStatsFilters({ from: '2026-12-10' }, TODAY)).toMatchObject({ period: 'custom', from: '2026-12-10', to: TODAY })
  })
  it('noto‘g‘ri sana va juda uzun oraliq', () => {
    expect(isDay('2026-02-30')).toBe(false)
    expect(isDay('2026-02-28')).toBe(true)
    expect(parseStatsFilters({ period: 'custom', from: '2026-02-30', to: 'x' }, TODAY)).toMatchObject({ period: '30', from: '2026-11-14', to: TODAY })
    // 366 kundan uzun emas; kelajak bugun bilan cheklanadi
    expect(parseStatsFilters({ from: '2020-01-01', to: '2026-12-31' }, '2027-06-01')).toMatchObject({ period: 'custom', from: '2025-12-31', to: '2026-12-31' })
    expect(parseStatsFilters({ from: '2026-12-01', to: '2027-01-31' }, TODAY)).toMatchObject({ period: 'custom', from: '2026-12-01', to: TODAY })
    expect(parseStatsFilters({ from: '2027-01-05' }, TODAY)).toMatchObject({ period: 'custom', from: TODAY, to: TODAY })
  })
  it('til, bo‘lim, muallif, saralash: faqat ruxsat etilgan qiymatlar', () => {
    expect(parseStatsFilters({ locale: 'RU', section: '3', author: '12', sort: '-read' }, TODAY)).toMatchObject({ locale: 'ru', section: '3', author: '12', sort: 'read', dir: 'desc' })
    expect(parseStatsFilters({ locale: 'de', section: '1 OR 1=1', author: 'abc', sort: 'title' }, TODAY)).toMatchObject({ locale: 'all', section: '', author: '', sort: 'title', dir: 'asc' })
    expect(parseStatsFilters({ sort: '-drop table' }, TODAY)).toMatchObject({ sort: 'views', dir: 'desc' })
    expect(parseStatsFilters({ locale: ['en', 'uz'] }, TODAY).locale).toBe('en')
  })
  it('statsQuery: standart qiymatlarsiz, custom’da sanalar bilan', () => {
    const f = parseStatsFilters({}, TODAY)
    expect(statsQuery(f)).toBe('period=30')
    expect(statsQuery(f, { sort: 'title', dir: 'asc', locale: 'uz' })).toBe('period=30&locale=uz&sort=title')
    const c = parseStatsFilters({ from: '2026-12-01', to: '2026-12-05', section: '2' }, TODAY)
    expect(statsQuery(c)).toBe('period=custom&from=2026-12-01&to=2026-12-05&section=2')
    expect(parseStatsFilters(Object.fromEntries(new URLSearchParams(statsQuery(c))), TODAY)).toEqual(c)
  })
})

describe('nisbatlar va formatlash', () => {
  it('maxraj 0 → N/A, hech qachon 0%', () => {
    expect(ratio(0, 0)).toEqual({ value: null, numerator: 0, denominator: 0 })
    expect(fmtRatio(ratio(5, 0))).toBe('N/A')
    expect(fmtRatio(ratio(0, 4))).toBe('0.0%')
    expect(fmtRatio(ratio(1, 3))).toBe('33.3%')
    expect(fmtRatio(null)).toBe('Ma’lumot yo‘q')
  })
  it('fmtInt guruhlaydi', () => {
    expect(fmtInt(1234567)).toBe('1 234 567')
    expect(fmtInt(12)).toBe('12')
  })
  it('hasData: yozuv yo‘q yoki davrdan keyin boshlangan — ma’lumot yo‘q', () => {
    const since: SinceMap = { pageview: '2026-12-01', share_click: '2026-12-20' }
    expect(hasData(since, 'pageview', TODAY)).toBe(true)
    expect(hasData(since, 'share_click', TODAY)).toBe(false)
    expect(hasData(since, 'read_complete', TODAY)).toBe(false)
  })
  it('readBaseFrom: o‘qib chiqish maxraji read_complete boshlangan kundan', () => {
    expect(readBaseFrom({ read_complete: '2026-12-10' }, '2026-12-01')).toBe('2026-12-10')
    expect(readBaseFrom({ read_complete: '2026-11-01' }, '2026-12-01')).toBe('2026-12-01')
    expect(readBaseFrom({}, '2026-12-01')).toBe('2026-12-01')
  })
  it('niceMax', () => {
    expect(niceMax(0)).toBe(1)
    expect(niceMax(7)).toBe(10)
    expect(niceMax(13)).toBe(20)
    expect(niceMax(240)).toBe(250)
  })
})

const ROWS: AggRow[] = [
  { metric: 'pageview', dim1: 'uz', dim2: 'article', dim3: '1', n: 10, nb: 6 },
  { metric: 'pageview', dim1: 'ru', dim2: 'article', dim3: '1', n: 4, nb: 4 },
  { metric: 'pageview', dim1: 'uz', dim2: 'home', dim3: '', n: 99, nb: 99 },
  { metric: 'pageview', dim1: 'en', dim2: 'article', dim3: '2', n: 3, nb: 3 },
  { metric: 'read_complete', dim1: '1', dim2: 'uz', dim3: '', n: 3 },
  { metric: 'read_complete', dim1: '1', dim2: 'ru', dim3: '', n: 1 },
  { metric: 'article_cta_view', dim1: '1', dim2: 'top_banner', dim3: 'uz', n: 8 },
  { metric: 'article_cta_view', dim1: '1', dim2: 'article_end', dim3: 'uz', n: 2 },
  { metric: 'article_cta_click', dim1: '1', dim2: 'article_end', dim3: 'uz', n: 1 },
  { metric: 'share_click', dim1: '1', dim2: 'telegram', dim3: 'uz', n: 2 },
  { metric: 'share_click', dim1: '2', dim2: 'copy', dim3: 'en', n: 1 },
  { metric: 'article_landing', dim1: '1', dim2: 'ai:chatgpt', dim3: 'uz', n: 2 },
  { metric: 'article_landing', dim1: '1', dim2: 'search:google', dim3: 'uz', n: 5 },
  { metric: 'article_landing', dim1: '1', dim2: 'search:yandex', dim3: 'ru', n: 1 },
  { metric: 'rec_click', dim1: '1', dim2: 'uz', dim3: '', n: 4 },
  { metric: 'markdown_fetch', dim1: '200', dim2: 'uz', dim3: '1', n: 7 },
  { metric: 'markdown_fetch', dim1: '404', dim2: 'uz', dim3: '', n: 7 },
  { metric: 'cta_click', dim1: 'footer', dim2: 'uz', dim3: '', n: 50 },
]

describe('foldArticles', () => {
  it('normalizeRow: maqola ID, til va kalit metrika bo‘yicha', () => {
    expect(normalizeRow(ROWS[0]!)).toEqual({ metric: 'pageview', article: '1', locale: 'uz', key: '' })
    expect(normalizeRow(ROWS[2]!)).toBeNull()
    expect(normalizeRow(ROWS[11]!)).toEqual({ metric: 'article_landing', article: '1', locale: 'uz', key: 'ai:chatgpt' })
    expect(normalizeRow(ROWS[15]!)).toEqual({ metric: 'markdown_fetch', article: '1', locale: 'uz', key: '200' })
    expect(normalizeRow(ROWS[16]!)).toBeNull()
    expect(normalizeRow(ROWS[17]!)).toBeNull()
  })
  it('barcha tillar', () => {
    const m = foldArticles(ROWS)
    expect([...m.keys()].sort()).toEqual(['1', '2'])
    const a = m.get('1')!
    expect(a.views).toEqual({ uz: 10, ru: 4, en: 0, total: 14 })
    expect(a.readBase).toBe(10)
    expect(a.readComplete).toBe(4)
    expect(a.ctaViews).toBe(10)
    expect(a.ctaClicks).toBe(1)
    expect(a.cta).toEqual({ top_banner: { views: 8, clicks: 0 }, article_end: { views: 2, clicks: 1 } })
    expect(a.shares).toBe(2)
    expect(a.shareBy).toEqual({ telegram: 2 })
    expect(a.sources).toEqual({ 'ai:chatgpt': 2, 'search:google': 5, 'search:yandex': 1 })
    expect(a.rec).toBe(4)
    expect(a.markdown).toEqual({ '200': 7 })
  })
  it('til filtri', () => {
    const ru = foldArticles(ROWS, 'ru').get('1')!
    expect(ru.views.total).toBe(4)
    expect(ru.readComplete).toBe(1)
    expect(ru.ctaViews).toBe(0)
    expect(ru.sources).toEqual({ 'search:yandex': 1 })
    expect(foldArticles(ROWS, 'en').has('1')).toBe(false)
  })
  it('sumAggs, kanal, asosiy manba', () => {
    const t = sumAggs(foldArticles(ROWS).values())
    expect(t.views.total).toBe(17)
    expect(t.shares).toBe(3)
    expect(channelTotal(t.sources, 'ai')).toBe(2)
    expect(channelTotal(t.sources, 'search')).toBe(6)
    expect(sumAggs(foldArticles(ROWS).values(), new Set(['2'])).views.total).toBe(3)
    expect(topSource({ 'search:google': 5, 'ai:chatgpt': 2 })).toBe('search:google')
    expect(topSource({ 'search:google': 2, 'ai:chatgpt': 2 })).toBe('ai:chatgpt')
    expect(topSource({})).toBeNull()
    expect(sourceLabel('ai:chatgpt')).toBe('AI · chatgpt')
    expect(sourceLabel('direct:direct')).toBe('To‘g‘ridan')
    expect(sourceLabel('other:unknown')).toBe('Boshqa · noma’lum')
    expect(sourceLabel(null)).toBe('—')
  })
})

const info = (id: string, title: string, publishedAt: string | null, section = 'Banklar'): ArticleInfo => ({
  id,
  found: true,
  title,
  sectionId: '1',
  sectionName: section,
  sectionKey: 'banks',
  publishedAt,
  authors: ['Puls tahririyati'],
  status: 'published',
  slugs: { uz: `m-${id}` },
  liveLocales: ['uz'],
})

describe('buildRow va sortRows', () => {
  const since: SinceMap = { pageview: '2026-12-01', read_complete: '2026-12-01', article_cta_view: '2026-12-01', article_cta_click: '2026-12-01', share_click: '2026-12-01', article_landing: '2026-12-01' }
  const all = foldArticles(ROWS)
  const rows: StatsRow[] = [
    buildRow(info('1', 'Banklar', '2026-12-01T10:00:00Z'), all.get('1')!, all.get('1')!, since, TODAY),
    buildRow(info('2', 'Anor', '2026-12-05T10:00:00Z', 'AI'), all.get('2')!, all.get('2')!, since, TODAY),
    buildRow(info('3', 'Valyuta', null, 'Iqtisod'), emptyAgg('3'), emptyAgg('3'), since, TODAY),
  ]
  it('nisbatlar: maxraj 0 → N/A, metrika yig‘ilmagan → null', () => {
    expect(fmtRatio(rows[0]!.read)).toBe('40.0%')
    expect(rows[0]!.ctr).toEqual({ value: 0.1, numerator: 1, denominator: 10 })
    expect(rows[2]!.read).toEqual({ value: null, numerator: 0, denominator: 0 })
    expect(fmtRatio(rows[2]!.read)).toBe('N/A')
    const r = buildRow(info('4', 'X', null), emptyAgg('4'), emptyAgg('4'), { pageview: '2026-12-01' }, TODAY)
    expect(r.read).toBeNull()
    expect(r.ctr).toBeNull()
    expect(rows[0]!.top).toBe('search:google')
  })
  it('ko‘rishlar kamayishi, sarlavha o‘sishi, sana (null oxirida), N/A doim oxirida', () => {
    expect(sortRows(rows, 'views', 'desc').map((r) => r.id)).toEqual(['1', '2', '3'])
    expect(sortRows(rows, 'views', 'asc').map((r) => r.id)).toEqual(['3', '2', '1'])
    expect(sortRows(rows, 'title', 'asc').map((r) => r.id)).toEqual(['2', '1', '3'])
    expect(sortRows(rows, 'date', 'desc').map((r) => r.id)).toEqual(['2', '1', '3'])
    expect(sortRows(rows, 'date', 'asc').map((r) => r.id)).toEqual(['1', '2', '3'])
    // #2: 0 / 3 = 0%, #3: 0 / 0 = N/A — ikki yo‘nalishda ham oxirida
    expect(sortRows(rows, 'read', 'asc').map((r) => r.id)).toEqual(['2', '1', '3'])
    expect(sortRows(rows, 'read', 'desc').map((r) => r.id)).toEqual(['1', '2', '3'])
    expect(sortRows(rows, 'en', 'desc')[0]!.id).toBe('2')
    expect(sortRows(rows, 'section', 'asc').map((r) => r.sectionName)).toEqual(['AI', 'Banklar', 'Iqtisod'])
    // teng qiymat: yangi sana birinchi
    expect(sortRows(rows, 'rec', 'desc').map((r) => r.id)).toEqual(['1', '2', '3'])
  })
  it('CSV: sarlavha, yig‘ilmagan metrika bo‘sh, N/A, formula injection', () => {
    const f = parseStatsFilters({}, TODAY)
    const evil = buildRow(info('5', '=HYPERLINK("x")', null), emptyAgg('5'), emptyAgg('5'), since, TODAY)
    const csv = toCsv(STATS_CSV_HEADER, statsCsvRows([rows[0]!, rows[2]!, evil], f, { ...since, rec_click: undefined }))
    const t = parseCsv(csv)
    expect(t.header).toEqual(STATS_CSV_HEADER)
    expect(t.records).toHaveLength(3)
    const obj = (i: number) => Object.fromEntries(t.header.map((h, j) => [h, t.records[i]!.cells[j]]))
    expect(obj(0)).toMatchObject({ articleId: '1', views: '14', viewsUz: '10', viewsRu: '4', readComplete: '4', readBaseViews: '10', readRatePct: '40', ctaClicks: '1', ctaCtrPct: '10', shares: '2', topSource: 'search:google', aiLandings: '2', searchLandings: '6', recClicks: '', from: '2026-11-14', to: TODAY })
    expect(obj(1)).toMatchObject({ articleId: '3', views: '0', readRatePct: 'N/A' })
    expect(obj(2)).toMatchObject({ title: `'=HYPERLINK("x")`, views: '0', readRatePct: 'N/A', recClicks: '' })
    // metrika umuman yig‘ilmagan bo‘lsa — bo‘sh katak, 0 emas
    const only = parseCsv(toCsv(STATS_CSV_HEADER, statsCsvRows([rows[0]!], f, { pageview: '2026-12-01' }))).records[0]!.cells
    const o = Object.fromEntries(STATS_CSV_HEADER.map((h, j) => [h, only[j]]))
    expect(o).toMatchObject({ views: '14', readComplete: '', readRatePct: '40', shares: '', topSource: '' })
  })
})

describe('fillDays', () => {
  it('ma’lumot boshlangan kundan 0 bilan to‘ldiradi', () => {
    expect(fillDays([{ day: '2026-12-12', n: 3 }], '2026-12-08', '2026-12-13', '2026-12-11')).toEqual([
      { day: '2026-12-11', n: 0 },
      { day: '2026-12-12', n: 3 },
      { day: '2026-12-13', n: 0 },
    ])
  })
  it('since davrdan oldin — davr boshidan; oy/yil chegarasi', () => {
    const d = fillDays([], '2026-12-30', '2027-01-02', '2026-01-01')
    expect(d.map((x) => x.day)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
    expect(d.every((x) => x.n === 0)).toBe(true)
  })
  it('since yo‘q yoki davrdan keyin — bo‘sh (Ma’lumot yo‘q)', () => {
    expect(fillDays([], '2026-12-01', '2026-12-13', undefined)).toEqual([])
    expect(fillDays([], '2026-12-01', '2026-12-13', '2026-12-20')).toEqual([])
  })
})
