import { describe, expect, it } from 'vitest'

import { claimTypes, classifySource, hostOf, mapClaimTypeToLegacy, mapLegacyClaimType, normalizeUrl, sourceDisplayName } from '../../src/lib/sources'

describe('normalizeUrl', () => {
  it('trims whitespace and trailing slashes', () => {
    expect(normalizeUrl('  https://cbu.uz/uz/press_center/releases/4997232/  ')).toBe('https://cbu.uz/uz/press_center/releases/4997232')
    expect(normalizeUrl('https://cbu.uz/')).toBe('https://cbu.uz')
    expect(normalizeUrl('https://cbu.uz//')).toBe('https://cbu.uz')
    expect(normalizeUrl('https://cbu.uz')).toBe('https://cbu.uz')
  })
  it('lowercases scheme and host but keeps path case', () => {
    expect(normalizeUrl('HTTPS://WWW.Finextra.com/NewsArticle/48825/')).toBe('https://www.finextra.com/NewsArticle/48825')
  })
  it('keeps query and fragment, stripping the slash before them', () => {
    expect(normalizeUrl('https://lex.uz/docs/123/?lang=uz#b5')).toBe('https://lex.uz/docs/123?lang=uz#b5')
  })
  it('treats variants as the same key', () => {
    const a = normalizeUrl('https://stat.uz/uz/ ')
    expect(normalizeUrl(' https://stat.uz/uz')).toBe(a)
  })
  it('handles empty and non-URL input', () => {
    expect(normalizeUrl(undefined)).toBe('')
    expect(normalizeUrl('   ')).toBe('')
    expect(normalizeUrl('cbu.uz/')).toBe('cbu.uz')
  })
})

describe('hostOf', () => {
  it('strips www and port', () => {
    expect(hostOf('https://www.CBU.uz:443/uz/')).toBe('cbu.uz')
    expect(hostOf('not a url')).toBe('')
  })
})

describe('classifySource (primary heuristic)', () => {
  it('marks known official domains and subdomains as primary', () => {
    expect(classifySource('https://cbu.uz/uz/press_center/releases/1/')).toEqual({ kind: 'primary', sourceType: 'regulator', orgIndex: -1 })
    expect(classifySource('https://lex.uz/docs/123').kind).toBe('primary')
    expect(classifySource('https://my.gov.uz/uz/service/1')).toMatchObject({ kind: 'primary', sourceType: 'government' })
    expect(classifySource('https://www.president.uz/uz/lists/view/1').sourceType).toBe('government')
    expect(classifySource('https://stat.uz/uz/').sourceType).toBe('statistics')
  })
  it('does not match look-alike domains', () => {
    expect(classifySource('https://notcbu.uz/x').kind).toBe('secondary')
    expect(classifySource('https://cbu.uz.example.com/x').kind).toBe('secondary')
  })
  it('marks the organization’s own domain as primary', () => {
    const orgs = [null, 'https://xb.uz/', 'kapitalbank.uz']
    expect(classifySource('https://www.xb.uz/uz/news/1', orgs)).toEqual({ kind: 'primary', sourceType: 'company', orgIndex: 1 })
    expect(classifySource('https://kapitalbank.uz/uz/', orgs).orgIndex).toBe(2)
  })
  it('defaults to secondary', () => {
    expect(classifySource('https://www.finextra.com/newsarticle/48825/x')).toEqual({ kind: 'secondary', sourceType: 'other', orgIndex: -1 })
    expect(classifySource('').kind).toBe('secondary')
  })
})

describe('claimType mapping', () => {
  it('maps legacy values into the new set', () => {
    expect(mapLegacyClaimType('fact')).toBe('fact')
    expect(mapLegacyClaimType('estimate')).toBe('estimate')
    expect(mapLegacyClaimType('opinion')).toBe('estimate')
    expect(mapLegacyClaimType('statement')).toBe('fact')
    expect(mapLegacyClaimType(null)).toBeNull()
    expect(mapLegacyClaimType('')).toBeNull()
  })
  it('keeps new values unchanged', () => {
    for (const v of claimTypes) expect(mapLegacyClaimType(v)).toBe(v)
  })
  it('maps back for rollback', () => {
    expect(mapClaimTypeToLegacy('calculation')).toBe('fact')
    expect(mapClaimTypeToLegacy('forecast')).toBe('estimate')
    expect(mapClaimTypeToLegacy('estimate')).toBe('estimate')
    expect(mapClaimTypeToLegacy('fact')).toBe('fact')
    expect(mapClaimTypeToLegacy(null)).toBeNull()
  })
})

describe('sourceDisplayName', () => {
  it('combines publisher and title or URL', () => {
    expect(sourceDisplayName('CBU', 'Asosiy stavka', 'https://cbu.uz/x/')).toBe('CBU — Asosiy stavka')
    expect(sourceDisplayName('CBU', '', 'https://www.cbu.uz/x/')).toBe('CBU — cbu.uz/x')
    expect(sourceDisplayName('', null, '')).toBe('')
  })
})

describe('classifySource (organization link on official domains)', () => {
  it('links the owning organization even for known official domains', () => {
    expect(classifySource('https://cbu.uz/uz/press_center/releases/1/', ['https://xb.uz', 'https://cbu.uz/'])).toEqual({ kind: 'primary', sourceType: 'regulator', orgIndex: 1 })
  })
})
