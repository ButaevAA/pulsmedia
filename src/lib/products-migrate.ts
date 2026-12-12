import type { Payload, PayloadRequest } from 'payload'

import { mapLegacyProducts, type LegacyOrg } from './products'

/**
 * Destruktiv bo‘lmagan ko‘chirish: har bir Organizations.products[] qatori → financial-products
 * (provider = o‘sha tashkilot; nom, tur yorlig‘i, tavsif, material, rasmiy havola saqlanadi; nashr qilingan holda).
 * Eski massiv o‘zgarmaydi. Takroriy ishga tushirish xavfsiz (legacyRef bo‘yicha).
 */
export async function copyLegacyProducts(payload: Payload, req?: Partial<PayloadRequest>): Promise<number> {
  const existing = await payload.find({ collection: 'financial-products', depth: 0, pagination: false, draft: true, select: { slug: true, legacyRef: true }, req })
  const taken = new Set(existing.docs.map((d) => d.slug))
  const done = new Set(existing.docs.map((d) => d.legacyRef).filter((x): x is string => !!x))
  const orgs = await payload.find({ collection: 'organizations', locale: 'all', depth: 0, pagination: false, sort: 'id', select: { slug: true, products: true }, req })
  let created = 0
  for (const org of orgs.docs as unknown as LegacyOrg[]) {
    for (const p of mapLegacyProducts(org, taken, done)) {
      const [first, ...rest] = (Object.keys(p.localized) as (keyof typeof p.localized)[]).map((l) => [l, p.localized[l]!] as const)
      const base = { slug: p.slug, provider: p.provider, productType: p.productType, officialUrl: p.officialUrl, article: p.article, legacyRef: p.legacyRef, _status: 'published' as const }
      const doc = await payload.create({ collection: 'financial-products', locale: first[0], data: { ...base, ...first[1] }, req })
      for (const [l, fields] of rest) await payload.update({ collection: 'financial-products', id: doc.id, locale: l, data: { ...fields, _status: 'published' }, req })
      created++
    }
  }
  return created
}
