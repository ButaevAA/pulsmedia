import type { CollectionConfig } from 'payload'

import { isEditorOrAdmin } from '../access'

export const Topics: CollectionConfig = {
  slug: 'topics',
  labels: { singular: 'Mavzu', plural: 'Mavzular' },
  admin: { useAsTitle: 'name', group: 'Tuzilma', defaultColumns: ['name', 'inTopicsBar', 'order'] },
  access: { read: () => true, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true },
    { name: 'slug', type: 'text', required: true, localized: true, index: true, admin: { description: 'ASCII, har tilda alohida' } },
    { name: 'description', type: 'textarea', localized: true },
    { name: 'cover', type: 'upload', relationTo: 'media', label: 'Dossye muqovasi' },
    { name: 'followable', type: 'checkbox', label: 'Kuzatish mumkin', defaultValue: true },
    { name: 'inTopicsBar', type: 'checkbox', label: 'Mavzular qatorida ko‘rsatish', defaultValue: false },
    { name: 'order', type: 'number', defaultValue: 0 },
    { name: 'seoTitle', type: 'text', localized: true },
    { name: 'seoDescription', type: 'textarea', localized: true },
  ],
}
