import type { CollectionConfig } from 'payload'

import { isEditorOrAdmin } from '../access'

/** Mualliflar va ekspertlar (PLAN.md 7.3–7.4). Faqat tasdiqlangan faktlar; bo‘sh maydon AI bilan to‘ldirilmaydi. */
export const Authors: CollectionConfig = {
  slug: 'authors',
  labels: { singular: 'Muallif', plural: 'Mualliflar va ekspertlar' },
  admin: { useAsTitle: 'name', group: 'Kontent', defaultColumns: ['name', 'kind', 'slug'] },
  access: { read: () => true, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', label: 'Ism', required: true, localized: true, admin: { description: 'Ruscha yozilishi muharrir tomonidan tasdiqlanadi.' } },
        { name: 'slug', type: 'text', label: 'Slug', required: true, unique: true, index: true, admin: { description: 'Masalan: abdulla-butaev (barcha tillarda bir xil)' } },
      ],
    },
    {
      name: 'kind',
      type: 'select',
      label: 'Turi',
      required: true,
      defaultValue: 'person',
      options: [
        { label: 'Shaxs (Person)', value: 'person' },
        { label: 'Tahririyat (Organization)', value: 'organization' },
      ],
    },
    { name: 'isFounder', type: 'checkbox', label: 'puls. asoschisi', defaultValue: false },
    { name: 'jsonLdId', type: 'text', label: 'JSON-LD @id', admin: { description: 'Barqaror ID, masalan https://pulsnotes.uz/#person-abdulla-butaev. O‘zgartirilmaydi.' } },
    { name: 'role', type: 'text', label: 'Qisqa lavozim', localized: true },
    { name: 'shortBio', type: 'textarea', label: 'Qisqa bio', localized: true },
    { name: 'bio', type: 'richText', label: 'To‘liq bio', localized: true },
    { name: 'photo', type: 'upload', relationTo: 'media', label: 'Foto (faqat haqiqiy fotosurat)' },
    {
      // V26 p18Pool: arxiv qaydlari (archive-*) muallif profilida ko‘rinmaydi (Topics.excludedArticles bilan bir xil qoida).
      name: 'excludedArticles',
      type: 'relationship',
      relationTo: 'articles',
      hasMany: true,
      maxDepth: 0,
      label: 'Profilda ko‘rsatilmaydigan materiallar',
      admin: { description: 'Profil sahifasi muallifning barcha materiallarini avtomatik ko‘rsatadi; bu yerda tanlanganlar (masalan, arxiv qaydlari) chiqarib tashlanadi.' },
    },
    { name: 'expertise', type: 'array', label: 'Ekspertlik yo‘nalishlari', fields: [{ name: 'label', type: 'text', localized: true }] },
    {
      name: 'links',
      type: 'array',
      label: 'Professional havolalar (sameAs)',
      fields: [
        { name: 'label', type: 'text', required: true },
        { name: 'url', type: 'text', required: true },
      ],
    },
    {
      name: 'facts',
      type: 'array',
      label: 'Tajriba faktlari',
      admin: { description: 'Har fakt tasdiq manbasi bilan. Tasdiqlanmagan fakt kiritilmaydi.' },
      fields: [
        { name: 'text', type: 'text', localized: true },
        { name: 'source', type: 'text', label: 'Tasdiq manbasi', required: true },
        { name: 'verifiedAt', type: 'date', label: 'Tekshirilgan sana' },
      ],
    },
    { name: 'aliases', type: 'array', label: 'Muqobil yozilishlar (tasdiqlangan)', fields: [{ name: 'value', type: 'text', required: true }] },
    { name: 'seoTitle', type: 'text', label: 'SEO title', localized: true },
    { name: 'seoDescription', type: 'textarea', label: 'SEO description', localized: true },
    { name: 'bioReviewedAt', type: 'date', label: 'Bio oxirgi marta tekshirilgan' },
  ],
}
