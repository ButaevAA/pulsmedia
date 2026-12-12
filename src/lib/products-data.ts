import { cache } from 'react'

import type { FinancialProduct } from '@/payload-types'

import { payloadClient } from './articles'
import type { Locale } from './i18n'

/**
 * Nashr qilingan mahsulot shu tilda (nomi shu tilda kiritilgan bo‘lsa). Local API kirish huquqini chetlab o‘tadi,
 * shuning uchun nashr holati aniq tekshiriladi: draft public sahifada ko‘rinmaydi.
 */
export const getProduct = cache(async (locale: Locale, slug: string): Promise<FinancialProduct | null> => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'financial-products',
    locale,
    depth: 1,
    limit: 1,
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
  })
  const p = res.docs[0]
  return p?.name ? p : null
})

/**
 * Tashkilotning nashr qilingan mahsulotlari (kiritilish tartibida, shu tildagi maydonlar bilan).
 * Nomi shu tilda kiritilmaganlari ham qaytadi: tashkilotda kolleksiya mahsuloti borligini bilish uchun
 * (bo‘lsa eski Organizations.products[] ishlatilmaydi); ko‘rsatishda nomsizlari tashlanadi.
 */
export const getProviderProducts = cache(async (locale: Locale, orgId: number): Promise<FinancialProduct[]> => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'financial-products',
    locale,
    depth: 0,
    pagination: false,
    sort: 'id',
    where: { and: [{ provider: { equals: orgId } }, { _status: { equals: 'published' } }] },
  })
  return res.docs
})
