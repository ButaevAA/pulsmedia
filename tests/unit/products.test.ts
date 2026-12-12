import { describe, expect, it } from 'vitest'

import { productGraph, productSchemaType } from '@/lib/jsonld'
import { formatTermValue, mapLegacyProducts, selectTerms, slugify, termsDate, uniqueSlug, verification } from '@/lib/products'

const row = (label: string, effectiveFrom: string, effectiveTo?: string, extra: Record<string, unknown> = {}) => ({ label, effectiveFrom, effectiveTo, ...extra })

describe('selectTerms: joriy va tarix', () => {
  const today = '2026-12-12'

  it('boshlangan va tugamagan qatorlar joriy, tugaganlari tarix, kelajakdagilari upcoming', () => {
    const terms = [
      row('Yillik stavka', '2026-06-01T12:00:00+05:00', '2026-11-30T12:00:00+05:00', { value: 22 }),
      row('Yillik stavka', '2026-12-01T12:00:00+05:00', undefined, { value: 21 }),
      row('Muddat', '2026-01-01', '2027-01-01'),
      row('Komissiya', '2027-01-01'),
    ]
    const { current, history, upcoming } = selectTerms(terms, today)
    expect(current.map((t) => [t.label, (t as { value?: number }).value])).toEqual([
      ['Yillik stavka', 21],
      ['Muddat', undefined],
    ])
    expect(history.map((t) => (t as { value?: number }).value)).toEqual([22])
    expect(upcoming.map((t) => t.label)).toEqual(['Komissiya'])
  })

  it('tugash kuni bugun bo‘lsa hali joriy; bugundan boshlangani joriy', () => {
    const { current } = selectTerms([row('A', '2026-01-01', '2026-12-12'), row('B', '2026-12-12')], today)
    expect(current.map((t) => t.label)).toEqual(['A', 'B'])
  })

  it('Toshkent vaqti bo‘yicha: 2026-12-11T20:00Z = 12-dekabr (Toshkent) — joriy', () => {
    const { current, upcoming } = selectTerms([row('A', '2026-12-11T20:00:00.000Z'), row('B', '2026-12-12T20:00:00.000Z')], today)
    expect(current.map((t) => t.label)).toEqual(['A'])
    expect(upcoming.map((t) => t.label)).toEqual(['B'])
  })

  it('bir nomli ustma-ust joriy qatorlardan eng kech boshlangani qoladi, qolgani tarixga', () => {
    const { current, history } = selectTerms([row('Stavka', '2026-01-01', undefined, { value: 1 }), row('stavka ', '2026-05-01', undefined, { value: 2 })], today)
    expect(current.map((t) => (t as { value?: number }).value)).toEqual([2])
    expect(history.map((t) => (t as { value?: number }).value)).toEqual([1])
  })

  it('sanasiz qator e’tiborsiz, bo‘sh ro‘yxat', () => {
    expect(selectTerms([row('A', '')], today).current).toEqual([])
    expect(selectTerms(null, today)).toEqual({ current: [], history: [], upcoming: [] })
  })

  it('termsDate va verification (90 kun)', () => {
    const cur = [row('A', '2026-11-01', undefined, { verifiedAt: '2026-09-01' }), row('B', '2026-11-28T12:00:00+05:00', undefined, { verifiedAt: '2026-12-01' })]
    expect(termsDate(cur)).toBe('2026-11-28T12:00:00+05:00')
    expect(termsDate([])).toBeNull()
    expect(verification(cur, today)).toEqual({ verifiedAt: '2026-09-01', stale: true })
    expect(verification([row('A', '2026-11-01', undefined, { verifiedAt: '2026-10-01' })], today)?.stale).toBe(false)
    expect(verification([row('A', '2026-11-01')], today)).toBeNull()
  })
})

describe('formatTermValue', () => {
  it('raqam + birlik/valyuta, matn, noma’lum — null (0 emas)', () => {
    expect(formatTermValue({ value: 21.5, unit: '%' }, 'uz')).toBe('21,5%')
    expect(formatTermValue({ value: 5000000, currency: 'UZS' }, 'uz')).toBe('5 000 000 UZS')
    expect(formatTermValue({ value: 36, unit: 'oy' }, 'en')).toBe('36 oy')
    expect(formatTermValue({ value: 0, unit: '%' }, 'uz')).toBe('0%')
    expect(formatTermValue({ valueText: 'Shartnoma bo‘yicha' }, 'uz')).toBe('Shartnoma bo‘yicha')
    expect(formatTermValue({ value: 24, unit: '%', valueText: 'birinchi yil' }, 'uz')).toBe('24% · birinchi yil')
    expect(formatTermValue({ value: null, valueText: ' ' }, 'uz')).toBeNull()
  })
})

describe('mapLegacyProducts: Organizations.products[] → financial-products', () => {
  const org = {
    id: 11,
    slug: 'bank-a',
    products: [
      { id: 'r1', name: { uz: 'Biznes hisobi', ru: 'Бизнес-счёт', en: null }, category: { uz: 'Hisob va to‘lovlar', ru: null }, description: { uz: 'Tavsif' }, article: 5, url: null },
      { id: 'r2', name: { uz: 'Biznes hisobi' }, category: null, description: null, article: { id: 7 }, url: ' https://bank.uz/x ' },
      { id: 'r3', name: { uz: '', ru: null }, category: null, description: null, article: null, url: null },
    ],
  }

  it('provider, nom/tur/tavsif tillar bo‘yicha, material va havola saqlanadi; tur taxmin qilinmaydi', () => {
    const out = mapLegacyProducts(org, new Set())
    expect(out).toHaveLength(2)
    expect(out[0]).toEqual({
      legacyRef: '11:r1',
      slug: 'bank-a-biznes-hisobi',
      provider: 11,
      productType: 'other',
      officialUrl: null,
      article: 5,
      localized: { uz: { name: 'Biznes hisobi', categoryLabel: 'Hisob va to‘lovlar', description: 'Tavsif' }, ru: { name: 'Бизнес-счёт', categoryLabel: null, description: null } },
    })
    expect(out[1]).toMatchObject({ legacyRef: '11:r2', slug: 'bank-a-biznes-hisobi-2', article: 7, officialUrl: 'https://bank.uz/x' })
  })

  it('takror ko‘chirmaydi (legacyRef) va band sluglarni chetlab o‘tadi', () => {
    const taken = new Set(['bank-a-biznes-hisobi'])
    const out = mapLegacyProducts(org, taken, new Set(['11:r1']))
    expect(out.map((p) => [p.legacyRef, p.slug])).toEqual([['11:r2', 'bank-a-biznes-hisobi-2']])
  })

  it('lokalizatsiyasiz (oddiy satr) qator ham uz sifatida o‘qiladi', () => {
    const out = mapLegacyProducts({ id: 3, slug: 'x', products: [{ id: 'a', name: 'Karta' }] }, new Set())
    expect(out[0]!.localized).toEqual({ uz: { name: 'Karta', categoryLabel: null, description: null } })
  })

  it('slugify / uniqueSlug', () => {
    expect(slugify('O‘zbek g‘alla kartasi')).toBe('ozbek-galla-kartasi')
    expect(slugify('Ипотека «Молодёжь»')).toBe('ipoteka-molodyozh')
    const taken = new Set(['a'])
    expect(uniqueSlug('a', taken)).toBe('a-2')
    expect(uniqueSlug('', taken)).toBe('mahsulot')
  })
})

describe('productGraph (JSON-LD)', () => {
  it('turi, provider @id, offers faqat raqamli qiymatlar bilan', () => {
    expect(productSchemaType('deposit')).toBe('BankAccount')
    expect(productSchemaType('mortgage')).toBe('LoanOrCredit')
    expect(productSchemaType('card')).toBe('FinancialProduct')
    const g = productGraph({
      locale: 'uz',
      path: '/uz/mahsulot/omonat/',
      slug: 'omonat',
      name: 'Omonat',
      productType: 'deposit',
      provider: { slug: 'bank-a', name: 'Bank A', type: 'bank' },
      terms: [
        { label: 'Yillik stavka', value: 20, unit: '%', effectiveFrom: '2026-12-01T12:00:00+05:00' },
        { label: 'Izoh', value: null },
      ],
      crumbs: [{ name: 'Bosh sahifa', path: '/uz/' }],
    })
    const product = g['@graph'].find((n) => n['@type'] === 'BankAccount')!
    expect(product['@id']).toBe('https://pulsnotes.uz/#product-omonat')
    expect(product.provider).toEqual({ '@id': 'https://pulsnotes.uz/#organization-bank-a' })
    const specs = (product.offers as { priceSpecification: Record<string, unknown>[] }).priceSpecification
    expect(specs).toEqual([{ '@type': 'UnitPriceSpecification', name: 'Yillik stavka', price: 20, unitText: '%', validFrom: '2026-12-01T12:00:00+05:00' }])
    const none = productGraph({ locale: 'uz', path: '/uz/mahsulot/x/', slug: 'x', name: 'X', provider: { slug: 'b', name: 'B' }, terms: [{ label: 'A', value: null }], crumbs: [] })
    expect(none['@graph'].find((n) => n['@type'] === 'FinancialProduct')!.offers).toBeUndefined()
  })
})
