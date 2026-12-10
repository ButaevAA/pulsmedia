import type { CollectionConfig } from 'payload'

import { isEditorOrAdmin } from '../access'
import { revalidateSite } from '../hooks/revalidate'

/**
 * Puls Data to‘plamlari (V26 D.datasets): grafik, jadval, CSV va schema.org Dataset shu yerdan.
 * Litsenziya: CC BY 4.0 (egasining qarori) — sahifada va CSV faylda ko‘rsatiladi.
 */
export const Datasets: CollectionConfig = {
  slug: 'datasets',
  labels: { singular: 'Ma’lumotlar to‘plami', plural: 'Puls Data' },
  admin: { useAsTitle: 'name', group: 'Kontent', defaultColumns: ['name', 'slug', 'unit', 'dataUpdatedAt'] },
  access: { read: () => true, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  hooks: { afterChange: [async ({ doc }) => (await revalidateSite(), doc)], afterDelete: [async ({ doc }) => (await revalidateSite(), doc)] },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true, label: 'Nomi' },
    { name: 'slug', type: 'text', required: true, unique: true, index: true, admin: { description: 'ASCII, barcha tillarda bir xil: /uz/data/<slug>/' } },
    { name: 'description', type: 'textarea', localized: true, label: 'Tavsif' },
    { name: 'unit', type: 'text', required: true, localized: true, label: 'Birlik', admin: { description: 'Masalan: mlrd so‘m; indeks · 2023 = 100' } },
    { name: 'currency', type: 'text', label: 'Valyuta (ISO kodi)', admin: { description: 'Bo‘sh bo‘lsa “Qo‘llanmaydi”.' } },
    {
      name: 'periodType',
      type: 'select',
      required: true,
      defaultValue: 'year',
      label: 'Davr turi',
      options: [
        { label: 'Yillik', value: 'year' },
        { label: 'Choraklik', value: 'quarter' },
        { label: 'Oylik', value: 'month' },
      ],
    },
    { name: 'standard', type: 'text', localized: true, label: 'Hisobot standarti / metodika' },
    {
      name: 'periods',
      type: 'array',
      required: true,
      minRows: 1,
      label: 'Davrlar',
      admin: { description: 'Eskidan yangiga: 2023, 2024… Har qatordagi qiymatlar shu tartibda.' },
      fields: [{ name: 'label', type: 'text', required: true }],
    },
    {
      name: 'series',
      type: 'array',
      required: true,
      minRows: 1,
      label: 'Qatorlar (tashkilotlar)',
      fields: [
        { name: 'organization', type: 'relationship', relationTo: 'organizations', required: true, label: 'Tashkilot' },
        { name: 'values', type: 'number', hasMany: true, required: true, label: 'Qiymatlar', admin: { description: 'Davrlar soni va tartibida.' } },
        { name: 'color', type: 'text', required: true, defaultValue: '#0274B6', label: 'Rang (hex)' },
      ],
    },
    { name: 'method', type: 'textarea', localized: true, label: 'Metodologiya izohi' },
    {
      name: 'isSample',
      type: 'checkbox',
      defaultValue: false,
      label: 'Sun’iy (namunaviy) ma’lumot',
      admin: { description: 'Belgilansa, CSV va schema.org tavsifida haqiqiy ko‘rsatkich emasligi aytiladi.' },
    },
    {
      name: 'sourceDocument',
      type: 'group',
      label: 'Manba hujjati',
      fields: [
        { name: 'title', type: 'text', localized: true, label: 'Sarlavha' },
        { name: 'date', type: 'date', label: 'Sana', admin: { date: { pickerAppearance: 'dayOnly' } } },
        { name: 'status', type: 'text', localized: true, label: 'Holati', admin: { description: 'Masalan: Ichki hujjat' } },
        { name: 'url', type: 'text', label: 'Havola', admin: { description: 'Bo‘sh bo‘lsa sarlavha havolasiz chiqadi.' } },
      ],
    },
    { name: 'articles', type: 'relationship', relationTo: 'articles', hasMany: true, maxDepth: 1, label: 'Shu raqamlarni tushuntiruvchi materiallar' },
    { name: 'dataUpdatedAt', type: 'date', required: true, label: 'Ma’lumot yangilangan sana', admin: { date: { pickerAppearance: 'dayOnly' } } },
    { name: 'order', type: 'number', defaultValue: 0, label: 'Tartib', admin: { description: 'Kichigi birinchi; birinchisi /data/ sahifasida standart.' } },
    { name: 'seoTitle', type: 'text', localized: true },
    { name: 'seoDescription', type: 'textarea', localized: true },
  ],
}
