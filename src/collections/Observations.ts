import type { CollectionConfig } from 'payload'

import { isLoggedIn } from '../access'

/**
 * Puls Data kuzatuvlari (addendum 6): bitta qiymat = to‘plam versiyasi × tashkilot × davr.
 * Faqat import endpoint’i, migratsiya va seed yozadi (admin’da yaratish/tahrir yo‘q). Noma’lum qiymat — bo‘sh (null), 0 emas.
 */
export const Observations: CollectionConfig = {
  slug: 'observations',
  labels: { singular: 'Kuzatuv', plural: 'Kuzatuvlar' },
  admin: {
    group: 'Puls Data',
    defaultColumns: ['dataset', 'version', 'organization', 'period', 'value', 'unit'],
    description: 'Versiyadagi qiymatlar. Faqat to‘plam sahifasidagi CSV import orqali yoziladi.',
  },
  access: { read: isLoggedIn, create: () => false, update: () => false, delete: () => false },
  indexes: [{ fields: ['version', 'organization', 'period'], unique: true }],
  fields: [
    { name: 'dataset', type: 'relationship', relationTo: 'datasets', required: true, index: true, label: 'To‘plam' },
    { name: 'version', type: 'relationship', relationTo: 'dataset-versions', required: true, index: true, label: 'Versiya' },
    { name: 'organization', type: 'relationship', relationTo: 'organizations', required: true, label: 'Tashkilot' },
    { name: 'period', type: 'text', required: true, label: 'Davr', admin: { description: 'To‘plam davrlaridan biri (masalan, 2025).' } },
    { name: 'value', type: 'number', label: 'Qiymat', admin: { description: 'Bo‘sh — noma’lum (0 emas).' } },
    { name: 'unit', type: 'text', label: 'Birlik' },
    { name: 'currency', type: 'text', label: 'Valyuta' },
    { name: 'sourceRef', type: 'relationship', relationTo: 'sources', label: 'Manba' },
    { name: 'locator', type: 'text', label: 'Joylashuv (sahifa, jadval, qator)' },
    { name: 'note', type: 'textarea', label: 'Izoh' },
  ],
}
