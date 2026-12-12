import { describe, expect, it } from 'vitest'

import { publicOwnershipAfterRead } from '@/hooks/entities'
import { entityOrganizationNode, entityOrgId, entitySchemaType } from '@/lib/jsonld'
import type { Organization } from '@/payload-types'

const base = (o: Partial<Organization>): Organization => ({ id: 1, name: 'Openbank', slug: 'openbank', type: 'bank', updatedAt: '', createdAt: '', ...o }) as Organization

describe('entitySchemaType', () => {
  it('turdan schema.org turini tanlaydi', () => {
    expect(entitySchemaType('bank')).toBe('BankOrCreditUnion')
    expect(entitySchemaType('regulator')).toBe('GovernmentOrganization')
    expect(entitySchemaType('government')).toBe('GovernmentOrganization')
    expect(entitySchemaType('fintech')).toBe('FinancialService')
    expect(entitySchemaType('payments')).toBe('FinancialService')
    expect(entitySchemaType('international')).toBe('Organization')
    expect(entitySchemaType('other')).toBe('Organization')
  })
})

describe('entityOrganizationNode', () => {
  it('bo‘sh maydonlar uchun xususiyat chiqarmaydi (eski tugun bilan bir xil)', () => {
    const node = entityOrganizationNode(base({ description: 'Tavsif', aliases: [{ value: 'Openbank' }, { value: 'Open Bank' }, { value: 'openbank' }] }))
    expect(node).toEqual({ '@type': 'BankOrCreditUnion', '@id': entityOrgId('openbank'), name: 'Openbank', description: 'Tavsif', alternateName: ['Open Bank'] })
  })
  it('yuridik nom, identifikatorlar, davlat, sayt va bosh/sho‘ba tashkilotlar', () => {
    const parent = base({ id: 2, slug: 'holding', name: 'Holding' })
    const sub = base({ id: 3, slug: 'leasing', name: 'Leasing' })
    const node = entityOrganizationNode(
      base({
        legalName: '“Openbank” ATB',
        brandName: 'Open',
        website: 'https://openbank.example/',
        country: 'UZ',
        identifiers: { inn: '123456789', swift: 'OPENUZ22', cbuCode: '01234', lei: null },
        relationships: [
          { type: 'parent', target: parent },
          { type: 'subsidiary', target: sub },
          { type: 'subsidiary', target: 4 }, // to‘ldirilmagan (slug yo‘q) — tashlab yuboriladi
          { type: 'partner', target: parent },
        ],
      }),
    )
    expect(node).toMatchObject({
      legalName: '“Openbank” ATB',
      alternateName: ['Open'],
      url: 'https://openbank.example/',
      sameAs: ['https://openbank.example/'],
      taxID: '123456789',
      identifier: [
        { '@type': 'PropertyValue', propertyID: 'SWIFT', value: 'OPENUZ22' },
        { '@type': 'PropertyValue', propertyID: 'CBU', value: '01234' },
      ],
      address: { '@type': 'PostalAddress', addressCountry: 'UZ' },
      parentOrganization: { '@id': entityOrgId('holding') },
      subOrganization: [{ '@id': entityOrgId('leasing') }],
    })
    expect(node).not.toHaveProperty('leiCode')
  })
  it('regulyator — GovernmentOrganization', () => {
    expect(entityOrganizationNode(base({ type: 'regulator', slug: 'cbu', name: 'Markaziy bank' }))['@type']).toBe('GovernmentOrganization')
  })
})

describe('publicOwnershipAfterRead', () => {
  const rows = [
    { ownerName: 'A', verified: true },
    { ownerName: 'B', verified: false },
    { ownerName: 'C' },
  ]
  const run = (user: unknown) => (publicOwnershipAfterRead as unknown as (a: unknown) => unknown)({ value: rows, req: { user } })
  it('public o‘qishda faqat tasdiqlangan egalik', () => {
    expect(run(null)).toEqual([{ ownerName: 'A', verified: true }])
  })
  it('tizimga kirgan foydalanuvchi hammasini ko‘radi', () => {
    expect(run({ id: 1 })).toEqual(rows)
  })
})
