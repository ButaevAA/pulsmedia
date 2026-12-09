import type { CollectionConfig } from 'payload'

import { isEditorOrAdmin } from '../access'

/** Banklar, to‘lov tizimlari, fintex, regulyatorlar. Materialga bog‘langanda tashkilot sahifasi o‘zi to‘ladi. */
export const Organizations: CollectionConfig = {
  slug: 'organizations',
  labels: { singular: 'Tashkilot', plural: 'Tashkilotlar' },
  admin: { useAsTitle: 'name', group: 'Tuzilma', defaultColumns: ['name', 'type', 'slug'] },
  access: { read: () => true, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true },
    { name: 'slug', type: 'text', required: true, unique: true, index: true },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: 'Bank', value: 'bank' },
        { label: 'To‘lov tizimi', value: 'payments' },
        { label: 'Fintex', value: 'fintech' },
        { label: 'Regulyator', value: 'regulator' },
        { label: 'Xalqaro kompaniya', value: 'international' },
      ],
    },
    { name: 'aliases', type: 'array', label: 'Matnda uchraydigan nomlar (bog‘lash taklifi uchun)', fields: [{ name: 'value', type: 'text', required: true }] },
    { name: 'profile', type: 'richText', localized: true },
    { name: 'logo', type: 'upload', relationTo: 'media' },
    { name: 'website', type: 'text' },
    { name: 'seoTitle', type: 'text', localized: true, admin: { description: 'Bo‘sh bo‘lsa shablondan: “<nom> yangiliklari — puls.”' } },
    { name: 'seoDescription', type: 'textarea', localized: true },
  ],
}
