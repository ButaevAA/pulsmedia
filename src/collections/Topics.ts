import type { CollectionConfig } from 'payload'

import { isEditorOrAdmin } from '../access'
import { revalidateSite } from '../hooks/revalidate'

export const Topics: CollectionConfig = {
  slug: 'topics',
  labels: { singular: 'Mavzu', plural: 'Mavzular' },
  admin: { useAsTitle: 'name', group: 'Tuzilma', defaultColumns: ['name', 'inTopicsBar', 'order'] },
  access: { read: () => true, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  hooks: { afterChange: [async ({ doc }) => (await revalidateSite(), doc)], afterDelete: [async ({ doc }) => (await revalidateSite(), doc)] },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true },
    { name: 'slug', type: 'text', required: true, localized: true, index: true, admin: { description: 'ASCII, har tilda alohida' } },
    { name: 'description', type: 'textarea', localized: true },
    { name: 'dossierSummary', type: 'textarea', localized: true, label: 'Dossye qisqacha', admin: { description: 'Bosh sahifadagi dossye kartasida chiqadi; bo‘sh bo‘lsa — tavsif.' } },
    { name: 'cover', type: 'upload', relationTo: 'media', label: 'Dossye muqovasi' },
    { name: 'followable', type: 'checkbox', label: 'Kuzatish mumkin', defaultValue: true },
    { name: 'inTopicsBar', type: 'checkbox', label: 'Mavzular qatorida ko‘rsatish', defaultValue: false },
    { name: 'order', type: 'number', defaultValue: 0 },
    {
      name: 'excludedArticles',
      type: 'relationship',
      relationTo: 'articles',
      hasMany: true,
      maxDepth: 0,
      label: 'Dossyeda ko‘rsatilmaydigan materiallar',
      admin: { description: 'Mavzu sahifasi shu mavzudagi barcha materiallarni avtomatik ko‘rsatadi; bu yerda tanlanganlar (masalan, arxiv qaydlari) chiqarib tashlanadi.' },
    },
    { name: 'seoTitle', type: 'text', localized: true },
    { name: 'seoDescription', type: 'textarea', localized: true },
  ],
}
