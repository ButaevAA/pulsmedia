import { describe, expect, it } from 'vitest'

import { contentFormats } from '@/lib/content'
import { correctionRows } from '@/lib/corrections'
import { glossarySlugError, termKey, termLocales } from '@/lib/glossary'
import { locales } from '@/lib/i18n'
import { GLOSSARY_SET_ID, glossaryIndexGraph, glossaryTermGraph, glossaryTermId, hreflangs, infoPageGraph, ORG_ID, SITE } from '@/lib/jsonld'
import { href } from '@/lib/routes'

type N = Record<string, unknown>
const nodes = (g: { '@graph': unknown[] }) => g['@graph'] as N[]
const byType = (g: { '@graph': unknown[] }, t: string) => nodes(g).filter((n) => n['@type'] === t)

describe('corrections', () => {
  it('faqat izohi bor materiallar, eng yangisi birinchi, sana contentUpdatedAt → publishedAt', () => {
    const rows = correctionRows([
      { id: 1, title: 'A', correctionNote: 'eski', contentUpdatedAt: '2026-11-20T10:00:00+05:00' },
      { id: 2, title: 'B', correctionNote: '   ' },
      { id: 3, title: 'C', correctionNote: 'yangi', contentUpdatedAt: '2026-11-28T16:10:00+05:00', publishedAt: '2026-11-28T06:10:00+05:00' },
      { id: 4, title: 'D', correctionNote: 'sanasiz nashr', publishedAt: '2026-11-25T09:00:00+05:00' },
      { id: 5, title: null, correctionNote: 'sarlavhasiz' },
    ])
    expect(rows.map((r) => r.article.id)).toEqual([3, 4, 1])
    expect(rows[0]).toMatchObject({ note: 'yangi', at: '2026-11-28T16:10:00+05:00' })
    expect(rows[1].at).toBe('2026-11-25T09:00:00+05:00')
  })
  it('bo‘sh ro‘yxat', () => {
    expect(correctionRows([])).toEqual([])
  })
})

describe('glossary helpers', () => {
  it('slug: ASCII kichik harf va chiziqcha', () => {
    expect(glossarySlugError('bnpl')).toBeNull()
    expect(glossarySlugError('buy-now-pay-later')).toBeNull()
    expect(glossarySlugError('')).toBeNull()
    expect(glossarySlugError('BNPL')).toBeTruthy()
    expect(glossarySlugError('murobaha ')).toBeTruthy()
    expect(glossarySlugError('мурабаха')).toBeTruthy()
    expect(glossarySlugError('a--b')).toBeTruthy()
  })
  it('atama faqat slug, nom va qisqa ta’rif bor tillarda mavjud', () => {
    const doc = { term: { uz: 'BNPL', ru: 'BNPL', en: '' }, slug: { uz: 'bnpl', ru: 'bnpl', en: 'bnpl' }, shortDefinition: { uz: 'Ta’rif', ru: null, en: 'Def' } }
    expect(termLocales(doc, locales)).toEqual(['uz'])
    expect(termLocales({ term: { en: 'X' }, slug: { en: 'x' }, shortDefinition: { en: 'd' } }, locales)).toEqual(['en'])
  })
  it('barqaror kalit: uz slugi, bo‘lmasa birinchi mavjud', () => {
    expect(termKey({ slug: { uz: 'nasiya', ru: 'rassrochka' } }, locales)).toBe('nasiya')
    expect(termKey({ slug: { ru: 'rassrochka', en: 'instalments' } }, locales)).toBe('rassrochka')
    expect(termKey({ slug: {} }, locales)).toBeNull()
  })
  it('hreflang faqat atama mavjud tillarga, x-default faqat uz bo‘lsa', () => {
    expect(hreflangs((l) => href(l, 'glossary', 'bnpl'), ['uz'])).toEqual({ uz: '/uz/lugat/bnpl/', 'x-default': '/uz/lugat/bnpl/' })
    expect(hreflangs((l) => href(l, 'glossary', 'bnpl'), ['ru', 'en'])).toEqual({ ru: '/ru/slovar/bnpl/', en: '/en/glossary/bnpl/' })
  })
})

describe('glossary JSON-LD', () => {
  const term = { key: 'bnpl', name: 'BNPL', description: 'Xaridni hozir olib, to‘lovni keyin to‘lash modeli.', path: '/uz/lugat/bnpl/', aliases: ['nasiya'] }
  it('atama sahifasi: DefinedTerm + DefinedTermSet + breadcrumb', () => {
    const g = glossaryTermGraph({ locale: 'uz', term, setName: 'Lug‘at', setPath: '/uz/lugat/', homeName: 'Bosh sahifa', dateModified: '2026-12-01T10:00:00Z' })
    const [dt] = byType(g, 'DefinedTerm')
    expect(dt).toMatchObject({ '@id': glossaryTermId('bnpl'), name: 'BNPL', alternateName: ['nasiya'], url: `${SITE}/uz/lugat/bnpl/`, inDefinedTermSet: { '@id': GLOSSARY_SET_ID } })
    expect(byType(g, 'DefinedTermSet')[0]).toMatchObject({ '@id': GLOSSARY_SET_ID, url: `${SITE}/uz/lugat/` })
    const [page] = byType(g, 'WebPage')
    expect(page).toMatchObject({ mainEntity: { '@id': glossaryTermId('bnpl') }, dateModified: '2026-12-01T15:00:00+05:00' })
    expect((byType(g, 'BreadcrumbList')[0].itemListElement as N[]).map((x) => x.name)).toEqual(['Bosh sahifa', 'Lug‘at', 'BNPL'])
    // Entity ID muhitdan mustaqil, sahifa URL’i bilan aralashmaydi.
    expect(glossaryTermId('bnpl')).toBe('https://pulsnotes.uz/#term-bnpl')
  })
  it('indeks: DefinedTermSet.hasDefinedTerm', () => {
    const g = glossaryIndexGraph({ locale: 'uz', path: '/uz/lugat/', name: 'Lug‘at', homeName: 'Bosh sahifa', terms: [term] })
    expect(byType(g, 'DefinedTermSet')[0].hasDefinedTerm).toEqual([{ '@id': glossaryTermId('bnpl') }])
    expect(byType(g, 'CollectionPage')[0]).toMatchObject({ about: { '@id': GLOSSARY_SET_ID } })
    const empty = glossaryIndexGraph({ locale: 'ru', path: '/ru/slovar/', name: 'Словарь', homeName: 'Главная', terms: [] })
    expect(byType(empty, 'DefinedTermSet')[0].hasDefinedTerm).toBeUndefined()
  })
})

describe('info pages JSON-LD', () => {
  it('Aloqa: ContactPage, publisher → tashkilot', () => {
    const g = infoPageGraph({ locale: 'uz', type: 'ContactPage', path: href('uz', 'contact'), name: 'Aloqa', homeName: 'Bosh sahifa' })
    expect(byType(g, 'ContactPage')[0]).toMatchObject({ url: `${SITE}/uz/aloqa/`, publisher: { '@id': ORG_ID } })
    expect(byType(g, 'NewsMediaOrganization')[0]).toMatchObject({ publishingPrinciples: `${SITE}/uz/tahririy-siyosat/`, correctionsPolicy: `${SITE}/uz/tuzatishlar/` })
  })
})

describe('research format', () => {
  it('kontent formatlarida bor', () => {
    expect(contentFormats.find((f) => f.value === 'research')).toMatchObject({ label: 'Tadqiqot', schemaType: 'Article' })
  })
})
