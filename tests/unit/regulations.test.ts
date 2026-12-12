import { describe, expect, it } from 'vitest'

import { regulationGraph } from '../../src/lib/jsonld'
import { inferDocType, inferStatus, legalForceOf, mapLegacyDocument, primaryDate, uniqueSlug } from '../../src/lib/regulations'

const NOW = new Date('2026-12-01T12:00:00+05:00')

describe('legalForceOf (status → schema.org legislationLegalForce)', () => {
  it('maps definite statuses', () => {
    expect(legalForceOf({ status: 'in-force' }, NOW)).toBe('InForce')
    expect(legalForceOf({ status: 'amended' }, NOW)).toBe('InForce')
    expect(legalForceOf({ status: 'repealed' }, NOW)).toBe('NotInForce')
    expect(legalForceOf({ status: 'draft-project' }, NOW)).toBe('NotInForce')
  })
  it('does not guess for unknown status', () => {
    expect(legalForceOf({ status: 'unknown' }, NOW)).toBeUndefined()
    expect(legalForceOf({}, NOW)).toBeUndefined()
  })
  it('adopted: depends on the effective date, unknown without one', () => {
    expect(legalForceOf({ status: 'adopted' }, NOW)).toBeUndefined()
    expect(legalForceOf({ status: 'adopted', effectiveAt: '2026-11-01' }, NOW)).toBe('InForce')
    expect(legalForceOf({ status: 'adopted', effectiveAt: '2028-01-01' }, NOW)).toBe('NotInForce')
  })
  it('expired documents are not in force', () => {
    expect(legalForceOf({ status: 'in-force', expiresAt: '2026-06-30' }, NOW)).toBe('NotInForce')
    expect(legalForceOf({ status: 'in-force', expiresAt: '2027-06-30' }, NOW)).toBe('InForce')
  })
})

describe('inferDocType / inferStatus', () => {
  it('recognises uz/ru/en document kinds', () => {
    expect(inferDocType('Banklar to‘g‘risidagi Qonun')).toBe('law')
    expect(inferDocType('Prezident farmoni')).toBe('decree')
    expect(inferDocType('Указ Президента')).toBe('decree')
    expect(inferDocType('Markaziy bank boshqaruvining qarori')).toBe('resolution')
    expect(inferDocType('Постановление правления ЦБ')).toBe('resolution')
    expect(inferDocType('To‘lov tashkilotlari to‘g‘risidagi nizom')).toBe('regulation')
    expect(inferDocType('Yo‘riqnoma № 5')).toBe('instruction')
    expect(inferDocType('Yillik hisobot 2025')).toBe('report')
    expect(inferDocType('Bank A — xizmat va ma’lumotlar hujjati · Ichki hujjat')).toBe('internal')
    expect(inferDocType('Taqdimot')).toBe('other')
  })
  it('reads status text, unknown otherwise', () => {
    expect(inferStatus('23-noyabrdagi e’lon: qaror loyihasi')).toBe('draft-project')
    expect(inferStatus('Kuchga kirgan')).toBe('in-force')
    expect(inferStatus('Утратил силу')).toBe('repealed')
    expect(inferStatus('Qabul qilingan')).toBe('adopted')
    expect(inferStatus('Ichki hujjat')).toBe('unknown')
    expect(inferStatus('')).toBe('unknown')
  })
})

describe('mapLegacyDocument (Organizations.documents[] → regulations)', () => {
  const bank = { id: 11, slug: 'bank-a', type: 'bank' }
  it('internal bank document: issuer = org, publication date, texts kept', () => {
    const m = mapLegacyDocument(
      { rowId: 'abc', date: '2026-11-27T07:00:00.000Z', url: null, title: { uz: 'Bank A — xizmat va ma’lumotlar hujjati' }, status: { uz: 'Ichki hujjat' } },
      bank,
      new Set(),
    )
    expect(m).toMatchObject({
      legacyKey: 'organizations:11:documents:abc',
      slug: 'bank-a-xizmat-va-malumotlar-hujjati',
      docType: 'internal',
      status: 'unknown',
      issuer: 11,
      affectedEntities: [],
      publishedAt: '2026-11-27T07:00:00.000Z',
      adoptedAt: null,
      originalUrl: null,
      title: { uz: 'Bank A — xizmat va ma’lumotlar hujjati' },
      statusText: { uz: 'Ichki hujjat' },
    })
  })
  it('legal act on a bank page: bank is affected, issuer unknown, adoption date, url kept', () => {
    const m = mapLegacyDocument(
      { rowId: 'r2', date: '2026-10-01T00:00:00.000Z', url: ' https://lex.uz/docs/123 ', title: { uz: 'MB boshqaruvi qarori', ru: 'Постановление ЦБ' }, status: { uz: 'Kuchga kirgan', ru: '' } },
      bank,
      new Set(),
    )!
    expect(m.docType).toBe('resolution')
    expect(m.status).toBe('in-force')
    expect(m.issuer).toBeNull()
    expect(m.affectedEntities).toEqual([11])
    expect(m.adoptedAt).toBe('2026-10-01T00:00:00.000Z')
    expect(m.publishedAt).toBeNull()
    expect(m.originalUrl).toBe('https://lex.uz/docs/123')
    expect(m.title).toEqual({ uz: 'MB boshqaruvi qarori', ru: 'Постановление ЦБ' })
    expect(m.statusText).toEqual({ uz: 'Kuchga kirgan' })
  })
  it('regulator page: the regulator is the issuer', () => {
    const m = mapLegacyDocument({ rowId: 'r3', title: { uz: 'Nizom' }, status: {} }, { id: 1, slug: 'cbu', type: 'regulator' }, new Set())!
    expect(m.issuer).toBe(1)
    expect(m.affectedEntities).toEqual([])
  })
  it('drops non-http urls and rows without a title; slugs stay unique', () => {
    const taken = new Set(['hisobot'])
    expect(mapLegacyDocument({ rowId: 'x', title: { uz: '  ' }, status: {} }, bank, taken)).toBeNull()
    const m = mapLegacyDocument({ rowId: 'y', url: 'javascript:alert(1)', title: { uz: 'Hisobot' }, status: {} }, bank, taken)!
    expect(m.originalUrl).toBeNull()
    expect(m.slug).toBe('hisobot-2')
    expect(uniqueSlug('hisobot', taken)).toBe('hisobot-3')
    expect(uniqueSlug('', new Set())).toBe('hujjat')
  })
  it('primaryDate prefers adoption, then publication, then effective date', () => {
    expect(primaryDate({ adoptedAt: 'a', publishedAt: 'b' })).toBe('a')
    expect(primaryDate({ publishedAt: 'b', effectiveAt: 'c' })).toBe('b')
    expect(primaryDate({ effectiveAt: 'c' })).toBe('c')
    expect(primaryDate({})).toBeNull()
  })
})

describe('regulationGraph', () => {
  const base = { locale: 'uz' as const, path: '/uz/hujjat/mb-qarori/', title: 'MB qarori', crumbs: [{ name: 'Bosh sahifa', path: '/uz/' }], now: NOW }
  const find = (g: ReturnType<typeof regulationGraph>, type: string) => g['@graph'].find((n) => n['@type'] === type) as Record<string, unknown>
  it('legal act → Legislation with identifier, date, legal force, issuer @id and original url', () => {
    const g = regulationGraph({
      ...base,
      docType: 'resolution',
      status: 'in-force',
      officialId: '3456',
      adoptedAt: '2026-10-01T00:00:00+05:00',
      originalUrl: 'https://lex.uz/docs/123',
      issuer: { slug: 'cbu', name: 'Markaziy bank', path: '/uz/tashkilot/cbu/' },
    })
    const doc = find(g, 'Legislation')
    expect(doc.legislationIdentifier).toBe('3456')
    expect(doc.legislationDate).toBe('2026-10-01')
    expect(doc.legislationLegalForce).toBe('https://schema.org/InForce')
    expect(doc.legislationPassedBy).toEqual({ '@id': 'https://pulsnotes.uz/#organization-cbu' })
    expect(doc.url).toBe('https://lex.uz/docs/123')
    expect(find(g, 'Organization')['@id']).toBe('https://pulsnotes.uz/#organization-cbu')
    expect(find(g, 'WebPage').mainEntity).toEqual({ '@id': doc['@id'] })
  })
  it('unknown status → no legislationLegalForce', () => {
    expect(find(regulationGraph({ ...base, docType: 'law', status: 'unknown' }), 'Legislation').legislationLegalForce).toBeUndefined()
  })
  it('report → Report, internal → DigitalDocument (page url when no original)', () => {
    expect(find(regulationGraph({ ...base, docType: 'report' }), 'Report')).toBeTruthy()
    const d = find(regulationGraph({ ...base, docType: 'internal', publishedAt: '2026-11-27T12:00:00+05:00' }), 'DigitalDocument')
    expect(d.datePublished).toBe('2026-11-27')
    expect(String(d.url)).toMatch(/\/uz\/hujjat\/mb-qarori\/$/)
    expect(d.legislationLegalForce).toBeUndefined()
  })
})
