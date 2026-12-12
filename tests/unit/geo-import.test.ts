import { describe, expect, it } from 'vitest'

import { BRAND_RE, isPulsUrl, mentionsBrand, normalizeCitations, parseIsoDate, pulsHosts, validatePromptCsv, validateResponseCsv } from '../../src/lib/geo/benchmark'
import { csvCell, parseCsv, toCsv, UTF8_BOM } from '../../src/lib/geo/csv'

const known = { organizations: ['kapitalbank', 'cbu'], topics: ['kartalar', 'karty'] }
const HEAD = 'promptId,locale,category,text,intent,entities,topics,targetUrls,testGroup,status'

describe('CSV parser', () => {
  it('handles quotes, escaped quotes, embedded newlines, CRLF and BOM; reports record start lines', () => {
    const t = parseCsv(`${UTF8_BOM}a,b\r\n1,"x, ""y""\nz"\r\n\r\n2,w\n`)
    expect(t.header).toEqual(['a', 'b'])
    expect(t.records).toEqual([
      { line: 2, cells: ['1', 'x, "y"\nz'] },
      { line: 5, cells: ['2', 'w'] },
    ])
  })
  it('unterminated quote is an error with line', () => {
    expect(parseCsv('a\n"oops\n').error).toEqual({ line: 2, message: expect.any(String) })
  })
})

describe('prompt CSV import validation', () => {
  it('accepts good rows (defaults testGroup=control, status=draft; upper-cases promptId)', () => {
    const r = validatePromptCsv(`${HEAD}\nuz-bank-001,uz,banks,"Qaysi bank, eng yaxshi?",taqqoslash,kapitalbank;cbu,kartalar,https://pulsnotes.uz/uz/banklar/a/,,\nRU-REG-001,RU,regulation,Текст,,,karty,,treatment,approved\n`, known)
    expect(r.ok).toBe(true)
    expect(r.rows).toHaveLength(2)
    expect(r.rows[0]).toMatchObject({ promptId: 'UZ-BANK-001', locale: 'uz', text: 'Qaysi bank, eng yaxshi?', entities: ['kapitalbank', 'cbu'], topics: ['kartalar'], testGroup: 'control', status: 'draft' })
    expect(r.rows[1]).toMatchObject({ locale: 'ru', testGroup: 'treatment', status: 'approved', topics: ['karty'] })
  })
  it('all-or-nothing with line-numbered errors: unknown slug, bad enum, bad url, empty text', () => {
    const r = validatePromptCsv(`${HEAD}\nUZ-1,uz,banks,ok,,nobank,,,,\nEN-1,de,crypto,,,,,notaurl,x,y\n`, known)
    expect(r.ok).toBe(false)
    expect(r.rows).toEqual([])
    const codes = r.errors.map((e) => `${e.line}:${e.code}`)
    expect(codes).toEqual(expect.arrayContaining(['2:unknown-entity', '3:locale', '3:category', '3:text', '3:url', '3:test-group', '3:status']))
    expect(r.errors.find((e) => e.code === 'unknown-entity')?.value).toBe('nobank')
  })
  it('unknown topic slug', () => {
    const r = validatePromptCsv(`${HEAD}\nUZ-1,uz,banks,ok,,,nope,,,\n`, known)
    expect(r.errors).toEqual([expect.objectContaining({ line: 2, code: 'unknown-topic', value: 'nope' })])
  })
  it('duplicate promptId in the file (case-insensitive)', () => {
    const r = validatePromptCsv(`${HEAD}\nUZ-1,uz,banks,a,,,,,,\nuz-1,uz,banks,b,,,,,,\n`, known)
    expect(r.ok).toBe(false)
    expect(r.errors).toEqual([expect.objectContaining({ line: 3, code: 'duplicate' })])
  })
  it('header problems: missing required, unknown column, empty file', () => {
    expect(validatePromptCsv('promptId,locale,text,foo\nA,uz,t,1\n', known).errors.map((e) => e.code)).toEqual(['missing-column', 'unknown-column'])
    expect(validatePromptCsv(`${HEAD}\n`, known).errors.map((e) => e.code)).toEqual(['empty'])
  })
  it('extra unquoted comma is reported', () => {
    const r = validatePromptCsv('promptId,locale,category,text\nA,uz,banks,a,b\n', known)
    expect(r.errors.map((e) => e.code)).toEqual(['extra-cells'])
  })
})

describe('response CSV import validation', () => {
  const H = 'promptId,status,answeredAt,brandMentioned,citations,responseExcerpt'
  it('good rows', () => {
    const r = validateResponseCsv(`${H}\nuz-bank-001,valid,2026-12-12,,https://pulsnotes.uz/uz/a/;https://kun.uz/b,"Puls yozishicha, …"\nEN-1,refused,2026-12-12T10:30,false,,\n`, { promptIds: ['UZ-BANK-001', 'EN-1'] })
    expect(r.ok).toBe(true)
    expect(r.rows[0]).toMatchObject({ promptId: 'UZ-BANK-001', status: 'valid', brandMentioned: null, citations: ['https://pulsnotes.uz/uz/a/', 'https://kun.uz/b'] })
    expect(r.rows[0].answeredAt).toBe('2026-12-12T07:00:00.000Z')
    expect(r.rows[1]).toMatchObject({ status: 'refused', brandMentioned: false, answeredAt: '2026-12-12T05:30:00.000Z' })
  })
  it('bad rows: unknown prompt, duplicate, status, date, brand, url, excerpt length', () => {
    const long = 'x'.repeat(4001)
    const r = validateResponseCsv(`${H}\nNOPE,valid,,,,\nEN-1,valid,,,,\nEN-1,ok,2026-13-01,maybe,ftp://x,${long}\n`, { promptIds: ['EN-1'] })
    expect(r.ok).toBe(false)
    expect(r.errors.map((e) => `${e.line}:${e.code}`)).toEqual(['2:unknown-prompt', '4:duplicate', '4:status', '4:date', '4:brand', '4:url', '4:excerpt'])
  })
  it('parseIsoDate', () => {
    expect(parseIsoDate('2026-02-30')).toBeNull()
    expect(parseIsoDate('2026-12-12T10:00:00Z')).toBe('2026-12-12T10:00:00.000Z')
    expect(parseIsoDate('12/12/2026')).toBeNull()
  })
})

describe('isPuls and brand detection', () => {
  const hosts = pulsHosts('http://localhost:3270')
  it('detects Puls hosts (www, site URL host) and rejects look-alikes', () => {
    expect(hosts).toEqual(['pulsnotes.uz', 'localhost'])
    expect(isPulsUrl('https://pulsnotes.uz/uz/a/', hosts)).toBe(true)
    expect(isPulsUrl('https://WWW.pulsnotes.uz/x', hosts)).toBe(true)
    expect(isPulsUrl('http://localhost:3270/uz/', hosts)).toBe(true)
    expect(isPulsUrl('https://pulsnotes.uz.evil.com/', hosts)).toBe(false)
    expect(isPulsUrl('https://notpulsnotes.uz/', hosts)).toBe(false)
    expect(isPulsUrl('not a url', hosts)).toBe(false)
    expect(isPulsUrl(null, hosts)).toBe(false)
  })
  it('brand regex: word “Puls” or pulsnotes, not “impulse”/“pulse”', () => {
    expect(BRAND_RE.source).toBe('\\bpuls\\b|pulsnotes')
    expect(mentionsBrand('According to Puls, …')).toBe(true)
    expect(mentionsBrand('puls. nashri')).toBe(true)
    expect(mentionsBrand('see pulsnotes.uz')).toBe(true)
    expect(mentionsBrand('an impulse purchase')).toBe(false)
    expect(mentionsBrand('heart pulse')).toBe(false)
    expect(mentionsBrand(null)).toBe(false)
  })
})

describe('normalizeCitations (hook)', () => {
  const hosts = ['pulsnotes.uz']
  const now = new Date('2026-12-12T10:00:00Z')
  it('sets isPuls, position, reviewer on review change; clears on unchecked; keeps on unchanged', () => {
    const prev = [
      { id: 'a', url: 'https://pulsnotes.uz/1/', review: 'correct', reviewedBy: { id: 7 }, reviewedAt: '2026-12-01T00:00:00.000Z' },
      { id: 'b', url: 'https://kun.uz/', review: 'unchecked' },
    ]
    const out = normalizeCitations(
      [
        { id: 'a', url: 'https://pulsnotes.uz/1/', review: 'correct' },
        { id: 'b', url: 'https://kun.uz/', review: 'incorrect' },
        { url: 'https://pulsnotes.uz/2/', review: 'bogus' },
      ],
      prev,
      { userId: 9, now, hosts },
    )
    expect(out.map((c) => [c.position, c.isPuls, c.review, c.reviewedBy, c.reviewedAt])).toEqual([
      [1, true, 'correct', 7, '2026-12-01T00:00:00.000Z'],
      [2, false, 'incorrect', 9, now.toISOString()],
      [3, true, 'unchecked', null, null],
    ])
  })
  it('matches previous rows by URL when ids are missing (re-import keeps review)', () => {
    const out = normalizeCitations([{ url: 'https://pulsnotes.uz/1/', review: 'correct' }], [{ id: 'a', url: 'https://pulsnotes.uz/1/', review: 'correct', reviewedBy: 7, reviewedAt: 'T' }], { userId: 9, now, hosts })
    expect(out[0]).toMatchObject({ reviewedBy: 7, reviewedAt: 'T' })
  })
})

describe('CSV export escaping', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('l1\nl2')).toBe('"l1\nl2"')
    expect(csvCell(' pad')).toBe('" pad"')
    expect(csvCell(null)).toBe('')
    expect(csvCell(3)).toBe('3')
    expect(csvCell(-3)).toBe('-3')
    expect(csvCell(true)).toBe('true')
  })
  it('neutralises formula injection (= + - @)', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell('+1')).toBe("'+1")
    expect(csvCell('-1')).toBe("'-1")
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)")
    expect(csvCell('=1,2')).toBe(`"'=1,2"`)
  })
  it('toCsv: BOM, header, CRLF; round-trips through parseCsv', () => {
    const s = toCsv(['a', 'b'], [['x, y', 'line\nbreak'], [1, '=bad']])
    expect(s.startsWith(UTF8_BOM)).toBe(true)
    expect(s.slice(1).split('\r\n')[0]).toBe('a,b')
    const back = parseCsv(s)
    expect(back.records.map((r) => r.cells)).toEqual([
      ['x, y', 'line\nbreak'],
      ['1', "'=bad"],
    ])
  })
})
