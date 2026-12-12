import type { CollectionBeforeValidateHook, CollectionConfig } from 'payload'

import { isAdmin, isEditorOrAdmin, publishedOrLoggedIn } from '../access'
import { revalidateSite } from '../hooks/revalidate'
import { DOC_STATUSES, DOC_TYPES, docStatusLabels, docTypeLabels } from '../lib/regulations'
import { slugify } from '../lib/slugify'

/** Slug bo‘sh bo‘lsa o‘zbekcha (yoki mavjud) nomdan; har doim ASCII. */
const slugBeforeValidate: CollectionBeforeValidateHook = ({ data }) => {
  if (!data) return data
  const title = typeof data.title === 'string' ? data.title : data.title && typeof data.title === 'object' ? (data.title.uz ?? Object.values(data.title)[0]) : ''
  const raw = typeof data.slug === 'string' && data.slug.trim() ? data.slug : typeof title === 'string' ? title : ''
  if (raw) data.slug = slugify(raw)
  return data
}

const dateField = (name: string, label: string, description?: string) => ({
  name,
  type: 'date' as const,
  label,
  admin: { date: { pickerAppearance: 'dayOnly' as const }, ...(description ? { description } : {}) },
})

/**
 * Hujjatlar va regulyatsiya (PLAN.md 11 “MB qarorlari va qonunlar tushuntirishi”, 12.3 PR 9, addendum 5 “Regulation”).
 * Public sahifa: /{til}/hujjat/{slug}/ (V26 #/document/...). Faqat nashr qilinganlari ochiq.
 * Yetishmagan qiymat bo‘sh qoladi (sahifada “ma’lumot yo‘q”), taxmin qilinmaydi.
 */
export const Regulations: CollectionConfig = {
  slug: 'regulations',
  labels: { singular: 'Hujjat', plural: 'Hujjatlar va regulyatsiya' },
  admin: {
    useAsTitle: 'title',
    group: 'Bilimlar bazasi',
    defaultColumns: ['title', 'docType', 'status', 'issuer', 'officialId', '_status'],
    listSearchableFields: ['title', 'slug', 'officialId'],
    description: 'Qonunlar, qarorlar, nizomlar, hisobotlar va ichki hujjatlar. Tashkilot sahifasining “Hisobotlar” tabi va /hujjat/ sahifasi shu yerdan.',
  },
  versions: { drafts: true, maxPerDoc: 50 },
  access: { read: publishedOrLoggedIn, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isAdmin },
  hooks: {
    beforeValidate: [slugBeforeValidate],
    afterChange: [async ({ doc }) => (await revalidateSite(), doc)],
    afterDelete: [async ({ doc }) => (await revalidateSite(), doc)],
  },
  fields: [
    { name: 'title', type: 'text', required: true, localized: true, label: 'Nomi' },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: 'Slug (ASCII, barcha tillar uchun bitta)',
      admin: { description: 'Bo‘sh qoldirilsa nomdan yaratiladi. URL: /uz/hujjat/<slug>/.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'docType',
          type: 'select',
          required: true,
          defaultValue: 'other',
          label: 'Hujjat turi',
          options: DOC_TYPES.map((value) => ({ value, label: docTypeLabels[value].uz })),
        },
        { name: 'typeText', type: 'text', localized: true, label: 'Turi (sahifadagi matn)', admin: { description: 'Ixtiyoriy, masalan “Ma’lumotlar hujjati”. Bo‘sh bo‘lsa hujjat turi nomi.' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'status',
          type: 'select',
          // Drafts’ning `_status` enum’i bilan to‘qnashmasligi uchun (enum_regulations_status band).
          enumName: 'enum_regulations_doc_status',
          required: true,
          defaultValue: 'unknown',
          label: 'Holati',
          options: DOC_STATUSES.map((value) => ({ value, label: docStatusLabels[value].uz })),
          admin: { description: 'JSON-LD legislationLegalForce shundan (noma’lum bo‘lsa ko‘rsatilmaydi).' },
        },
        { name: 'statusText', type: 'text', localized: true, label: 'Maqomi (sahifadagi matn)', admin: { description: 'Ixtiyoriy, masalan “Ichki hujjat”, “Muhokamadagi loyiha”. Bo‘sh bo‘lsa holat nomi.' } },
      ],
    },
    { name: 'officialId', type: 'text', label: 'Rasmiy raqami', admin: { description: 'Ro‘yxatdan o‘tkazish raqami yoki hujjat raqami (masalan Lex.uz dagi).' } },
    { name: 'issuer', type: 'relationship', relationTo: 'organizations', label: 'Chiqargan organ / tashkilot' },
    {
      type: 'row',
      fields: [
        dateField('adoptedAt', 'Qabul qilingan'),
        dateField('publishedAt', 'E’lon qilingan'),
        dateField('effectiveAt', 'Kuchga kirgan / kiradi'),
        dateField('expiresAt', 'Amal qilish muddati tugaydi'),
      ],
    },
    {
      name: 'originalUrl',
      type: 'text',
      label: 'Rasmiy matn (asl hujjat)',
      admin: { description: 'Masalan lex.uz yoki regulyator saytidagi sahifa.' },
      validate: (v: string | null | undefined) => (!v || /^https?:\/\/\S+$/i.test(v) ? true : 'To‘liq URL kiriting (https://…).'),
    },
    { name: 'sourceRef', type: 'relationship', relationTo: 'sources', label: 'Manba', admin: { description: 'Hujjat haqidagi ma’lumot olingan manba (Manbalar ro‘yxatidan).' } },
    {
      name: 'summary',
      type: 'textarea',
      localized: true,
      label: 'Bu siz uchun nimani anglatadi',
      admin: { description: 'Oddiy tilda qisqa tushuntirish. Xatboshilar bo‘sh qator bilan ajratiladi.' },
    },
    {
      name: 'sections',
      type: 'array',
      label: 'Hujjat bo‘limlari',
      labels: { singular: 'Bo‘lim', plural: 'Bo‘limlar' },
      admin: { description: 'Materiallardagi dalil havolalari uchun (#doc-section-<kalit>).' },
      fields: [
        { name: 'anchor', type: 'text', required: true, label: 'Kalit (ASCII)', admin: { description: 'Masalan: scope, conditions, method.' } },
        { name: 'title', type: 'text', required: true, localized: true, label: 'Sarlavha' },
        { name: 'text', type: 'textarea', localized: true, label: 'Matn' },
      ],
    },
    { name: 'affectedEntities', type: 'relationship', relationTo: 'organizations', hasMany: true, label: 'Tegishli tashkilotlar', admin: { description: 'Hujjat ta’sir qiladigan banklar, to‘lov tizimlari va boshqalar.' } },
    { name: 'relatedArticles', type: 'relationship', relationTo: 'articles', hasMany: true, label: 'Tegishli materiallar' },
    { name: 'topics', type: 'relationship', relationTo: 'topics', hasMany: true, label: 'Mavzular', admin: { position: 'sidebar' } },
    { name: 'amends', type: 'relationship', relationTo: 'regulations', hasMany: true, label: 'O‘zgartiradi', admin: { position: 'sidebar', description: 'Bu hujjat o‘zgartirgan hujjatlar.' } },
    { name: 'amendedBy', type: 'relationship', relationTo: 'regulations', hasMany: true, label: 'O‘zgartirilgan', admin: { position: 'sidebar', description: 'Bu hujjatni o‘zgartirgan hujjatlar.' } },
    {
      name: 'legacyKey',
      type: 'text',
      index: true,
      label: 'Ko‘chirilgan qator',
      admin: { position: 'sidebar', readOnly: true, description: 'Tashkilotning eski “Hisobotlar va hujjatlar” qatoridan ko‘chirilgan bo‘lsa.' },
    },
  ],
}
