import type { CollectionConfig } from 'payload'

import { isEditorOrAdmin } from '../access'

const localeOptions = [
  { label: 'UZ', value: 'uz' },
  { label: 'RU', value: 'ru' },
  { label: 'EN', value: 'en' },
]

/**
 * SEO/GEO Quality Gate jurnali (PLAN.md 12.2 qaror 1; addendum 4.4, 12 `seo_geo_audits`).
 * Har nashr urinishida (qo‘lda yoki rejalashtirilgan) har til uchun bitta yozuv: avtomatik va tahrirchi bahosi,
 * natija (o‘tdi / bloklandi / tahrirchi bahosi bilan), to‘xtatgan sabablar. Autosave’da yozilmaydi.
 * Faqat server hook’lari yozadi; hech kim tahrirlay yoki o‘chira olmaydi. O‘qish — muharrir va admin.
 */
export const SeoGeoAudits: CollectionConfig = {
  slug: 'seo-geo-audits',
  labels: { singular: 'SEO/GEO tekshiruvi', plural: 'SEO/GEO tekshiruvlari' },
  admin: {
    useAsTitle: 'summary',
    group: 'Tizim',
    defaultColumns: ['summary', 'locale', 'result', 'autoSeo', 'autoGeo', 'user', 'createdAt'],
    description: 'Nashr urinishlaridagi SEO va GEO ballari (avtomatik va tahrirchi), natija va sabablar. Yozuvlar avtomatik qo‘shiladi.',
  },
  access: {
    read: isEditorOrAdmin,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  defaultSort: '-createdAt',
  fields: [
    { name: 'summary', type: 'text', label: 'Qisqacha', admin: { readOnly: true } },
    { name: 'article', type: 'relationship', relationTo: 'articles', label: 'Material', index: true, admin: { readOnly: true } },
    { name: 'locale', type: 'select', label: 'Til', options: localeOptions, admin: { readOnly: true } },
    {
      name: 'trigger',
      type: 'select',
      label: 'Qayerdan',
      options: [
        { label: 'Qo‘lda nashr', value: 'manual' },
        { label: 'Rejalashtirilgan nashr', value: 'scheduled' },
      ],
      admin: { readOnly: true },
    },
    {
      name: 'result',
      type: 'select',
      label: 'Natija',
      required: true,
      index: true,
      options: [
        { label: 'O‘tdi', value: 'pass' },
        { label: 'Bloklandi', value: 'blocked' },
        { label: 'Tahrirchi bahosi bilan (override)', value: 'override' },
      ],
      admin: { readOnly: true },
    },
    { name: 'autoSeo', type: 'number', label: 'SEO (avtomatik)', admin: { readOnly: true } },
    { name: 'autoGeo', type: 'number', label: 'GEO (avtomatik)', admin: { readOnly: true } },
    { name: 'editorSeo', type: 'number', label: 'SEO (tahrirchi)', admin: { readOnly: true } },
    { name: 'editorGeo', type: 'number', label: 'GEO (tahrirchi)', admin: { readOnly: true } },
    { name: 'editorNotes', type: 'textarea', label: 'Tahrirchi izohi', admin: { readOnly: true } },
    { name: 'reasons', type: 'json', label: 'To‘xtatgan sabablar', admin: { readOnly: true } },
    { name: 'tasks', type: 'json', label: 'Tuzatish vazifalari', admin: { readOnly: true } },
    { name: 'user', type: 'relationship', relationTo: 'users', label: 'Kim', admin: { readOnly: true } },
  ],
}
