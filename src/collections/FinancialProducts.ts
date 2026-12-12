import type { CollectionConfig } from 'payload'

import { isEditorOrAdmin, publishedOrLoggedIn } from '../access'
import { revalidateSite } from '../hooks/revalidate'
import { PRODUCT_TYPES, TERM_CURRENCIES } from '../lib/products'

const dayOnly = { date: { pickerAppearance: 'dayOnly' as const, displayFormat: 'd-MMM yyyy' } }

/**
 * Moliyaviy mahsulotlar (PLAN.md 12.3 PR 9, addendum 5: provider, turi, shartlar, valyuta, amal qilish sanasi, manba).
 * Sahifa: /{til}/mahsulot/{slug}/ (V26 #/product/:id). Shartlar tarixi bilan: joriy shart —
 * amal qilish sanasi bugungacha boshlangan va tugash sanasi yo‘q yoki hali o‘tmagan qator; qolganlari tarix.
 * Ochiq sahifada faqat nashr qilingan mahsulotlar ko‘rinadi.
 */
export const FinancialProducts: CollectionConfig = {
  slug: 'financial-products',
  labels: { singular: 'Moliyaviy mahsulot', plural: 'Moliyaviy mahsulotlar' },
  admin: {
    useAsTitle: 'name',
    group: 'Bilimlar bazasi',
    defaultColumns: ['name', 'provider', 'productType', '_status', 'updatedAt'],
    listSearchableFields: ['name', 'slug'],
    description: 'Bank va fintex mahsulotlari: shartlar tarixi, amal qilish sanasi va manbasi bilan. Noma’lum qiymat bo‘sh qoldiriladi (0 yozilmaydi).',
  },
  versions: { drafts: true, maxPerDoc: 50 },
  access: { read: publishedOrLoggedIn, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  hooks: { afterChange: [async ({ doc }) => (await revalidateSite(), doc)], afterDelete: [async ({ doc }) => (await revalidateSite(), doc)] },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true, label: 'Nomi' },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: 'Slug',
      admin: { description: 'ASCII, barcha tillarda bir xil: /uz/mahsulot/<slug>/' },
      validate: (v: unknown) => (typeof v === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v) ? true : 'Faqat kichik lotin harflari, raqamlar va “-”.'),
    },
    {
      type: 'row',
      fields: [
        { name: 'provider', type: 'relationship', relationTo: 'organizations', required: true, label: 'Provayder (tashkilot)' },
        {
          name: 'productType',
          type: 'select',
          required: true,
          label: 'Mahsulot turi',
          options: PRODUCT_TYPES.map((t) => ({ label: t.label, value: t.value })),
        },
      ],
    },
    { name: 'categoryLabel', type: 'text', localized: true, label: 'Turi (sahifada)', admin: { description: 'Sahifada “Turi” qatorida va tashkilot sahifasida yorliq sifatida. Masalan: “Hisob va to‘lovlar”. Bo‘sh bo‘lsa mahsulot turi nomi.' } },
    { name: 'description', type: 'textarea', localized: true, label: 'Tavsif' },
    { name: 'currency', type: 'select', hasMany: true, label: 'Valyuta', options: TERM_CURRENCIES.map((c) => ({ label: c, value: c })) },
    { name: 'eligibility', type: 'textarea', localized: true, label: 'Kimlar uchun (talablar)' },
    { name: 'officialUrl', type: 'text', label: 'Rasmiy sahifa' },
    { name: 'article', type: 'relationship', relationTo: 'articles', label: 'Batafsil material' },
    { name: 'relatedArticles', type: 'relationship', relationTo: 'articles', hasMany: true, label: 'Mahsulot tahlillari', admin: { description: 'Sahifadagi “Mahsulot tahlillari” bloki (faqat shu tilda nashr qilinganlari).' } },
    { name: 'topics', type: 'relationship', relationTo: 'topics', hasMany: true, label: 'Mavzular' },
    {
      name: 'terms',
      type: 'array',
      label: 'Shartlar (tarixi bilan)',
      labels: { singular: 'Shart', plural: 'Shartlar' },
      admin: {
        description:
          'Shart o‘zgarsa eski qator o‘chirilmaydi: unga “Amal qilish tugashi” sanasi qo‘yiladi va yangi qator qo‘shiladi. Joriy — boshlanish sanasi bugungacha, tugash sanasi yo‘q yoki hali kelmagan (tugash kuni ham kiradi).',
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'label', type: 'text', required: true, localized: true, label: 'Shart nomi', admin: { description: 'Masalan: “Yillik stavka”.' } },
            { name: 'value', type: 'number', label: 'Qiymat (raqam)', admin: { description: 'Noma’lum bo‘lsa bo‘sh.' } },
            { name: 'unit', type: 'text', localized: true, label: 'Birlik', admin: { description: 'Masalan: %, so‘m / oy, oy.' } },
            { name: 'currency', type: 'select', label: 'Valyuta', options: TERM_CURRENCIES.map((c) => ({ label: c, value: c })) },
          ],
        },
        { name: 'valueText', type: 'text', localized: true, label: 'Qiymat (matn)', admin: { description: 'Raqam bo‘lmagan shart yoki izoh.' } },
        {
          type: 'row',
          fields: [
            { name: 'effectiveFrom', type: 'date', required: true, label: 'Amal qilish boshlanishi', admin: dayOnly },
            { name: 'effectiveTo', type: 'date', label: 'Amal qilish tugashi', admin: dayOnly },
            { name: 'verifiedAt', type: 'date', label: 'Oxirgi tekshiruv', admin: dayOnly },
          ],
        },
        { name: 'sourceRef', type: 'relationship', relationTo: 'sources', label: 'Manba' },
      ],
    },
    {
      name: 'legacyRef',
      type: 'text',
      index: true,
      label: 'Ko‘chirilgan qator',
      admin: { position: 'sidebar', readOnly: true, description: 'Tashkilot “Mahsulotlar” ro‘yxatidagi asl qator (org ID:qator ID). Takroriy ko‘chirishdan himoya.' },
    },
  ],
}
