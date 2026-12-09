import type { CollectionConfig } from 'payload'

import { isAdmin, isEditorOrAdmin } from '../access'

/** Menyudagi bo‘limlar: Banklar, Fintex, To‘lovlar, Iqtisodiyot, SI. */
export const Sections: CollectionConfig = {
  slug: 'sections',
  labels: { singular: 'Bo‘lim', plural: 'Bo‘limlar' },
  admin: { useAsTitle: 'name', group: 'Tuzilma' },
  access: { read: () => true, create: isAdmin, update: isEditorOrAdmin, delete: isAdmin },
  fields: [
    { name: 'key', type: 'select', required: true, unique: true, options: ['banks', 'fintech', 'payments', 'economy', 'ai'] },
    { name: 'name', type: 'text', required: true, localized: true },
    { name: 'description', type: 'textarea', localized: true },
    { name: 'seoTitle', type: 'text', localized: true },
    { name: 'seoDescription', type: 'textarea', localized: true },
    { name: 'order', type: 'number', defaultValue: 0 },
  ],
}
