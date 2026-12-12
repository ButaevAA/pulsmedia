import type { CollectionConfig } from 'payload'

import { isEditorOrAdmin } from '../access'
import { organizationResolveEndpoint } from '../hooks/entities'
import { revalidateSite } from '../hooks/revalidate'
import { knowledgeBaseFields } from './organization-kb'

/** Banklar, to‘lov tizimlari, fintex, regulyatorlar. Materialga bog‘langanda tashkilot sahifasi o‘zi to‘ladi. */
export const Organizations: CollectionConfig = {
  slug: 'organizations',
  labels: { singular: 'Tashkilot', plural: 'Tashkilotlar' },
  admin: { useAsTitle: 'name', group: 'Tuzilma', defaultColumns: ['name', 'type', 'slug'] },
  endpoints: [organizationResolveEndpoint],
  access: { read: () => true, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  hooks: { afterChange: [async ({ doc }) => (await revalidateSite(), doc)], afterDelete: [async ({ doc }) => (await revalidateSite(), doc)] },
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
        { label: 'Davlat organi', value: 'government' },
        { label: 'Boshqa', value: 'other' },
      ],
    },
    { name: 'aliases', type: 'array', label: 'Matnda uchraydigan nomlar (bog‘lash taklifi uchun)', fields: [{ name: 'value', type: 'text', required: true }] },
    { name: 'profile', type: 'richText', localized: true },
    { name: 'logo', type: 'upload', relationTo: 'media' },
    { name: 'website', type: 'text' },
    { name: 'description', type: 'textarea', localized: true, label: 'Qisqa tavsif', admin: { description: 'Sahifa sarlavhasi ostida va “Profil” blokida ko‘rinadi.' } },
    { name: 'status', type: 'text', localized: true, label: 'Maqomi', admin: { description: 'Masalan: “Davlat banki”. Bo‘sh bo‘lsa “Tashkilot”.' } },
    { name: 'profileUpdatedAt', type: 'date', label: 'Profil yangilangan sana', admin: { date: { pickerAppearance: 'dayOnly' }, description: 'Bo‘sh bo‘lsa yozuvning oxirgi tahrir sanasi.' } },
    { name: 'topics', type: 'relationship', relationTo: 'topics', hasMany: true, label: 'Mavzular' },
    {
      name: 'products',
      type: 'array',
      label: 'Mahsulotlar',
      labels: { singular: 'Mahsulot', plural: 'Mahsulotlar' },
      admin: {
        description:
          'eski — Moliyaviy mahsulotlar kolleksiyasiga ko‘chirildi. Yangi mahsulotni “Bilimlar bazasi → Moliyaviy mahsulotlar”da kiriting; bu ro‘yxat faqat tashkilotning kolleksiyada nashr qilingan mahsuloti bo‘lmasa ko‘rinadi.',
      },
      fields: [
        { name: 'name', type: 'text', required: true, localized: true, label: 'Nomi' },
        { name: 'category', type: 'text', localized: true, label: 'Turi', admin: { description: 'Masalan: “Hisob va to‘lovlar”.' } },
        { name: 'description', type: 'textarea', localized: true, label: 'Tavsif' },
        { name: 'article', type: 'relationship', relationTo: 'articles', label: 'Batafsil material' },
        { name: 'url', type: 'text', label: 'Rasmiy sahifa (material bo‘lmasa)' },
      ],
    },
    {
      name: 'datasets',
      type: 'array',
      label: 'Raqamlar (Puls Data)',
      labels: { singular: 'Dataset', plural: 'Datasetlar' },
      fields: [
        { name: 'name', type: 'text', required: true, localized: true, label: 'Nomi' },
        { name: 'meta', type: 'text', localized: true, label: 'Birlik va davr', admin: { description: 'Masalan: “mlrd so‘m · 2023–2026”.' } },
        { name: 'datasetKey', type: 'text', label: 'Puls Data dataset kaliti', admin: { description: 'Masalan: bank-assets.' } },
      ],
    },
    {
      name: 'documents',
      type: 'array',
      label: 'Hisobotlar va hujjatlar',
      labels: { singular: 'Hujjat', plural: 'Hujjatlar' },
      admin: { description: 'eski — ko‘chirildi: hujjatlar endi “Bilimlar bazasi → Hujjatlar va regulyatsiya”da. Bu ro‘yxat faqat zaxira (kolleksiyada hujjat bo‘lmasa sahifada ko‘rinadi).' },
      fields: [
        { name: 'title', type: 'text', required: true, localized: true, label: 'Nomi' },
        { name: 'date', type: 'date', label: 'Sana', admin: { date: { pickerAppearance: 'dayOnly' } } },
        { name: 'status', type: 'text', localized: true, label: 'Maqomi', admin: { description: 'Masalan: “Ichki hujjat”, “Rasmiy hisobot”.' } },
        { name: 'url', type: 'text', label: 'Havola (asl hujjat)' },
      ],
    },
    ...knowledgeBaseFields,
    { name: 'seoTitle', type: 'text', localized: true, admin: { description: 'Bo‘sh bo‘lsa shablondan: “<nom> yangiliklari — puls.”' } },
    { name: 'seoDescription', type: 'textarea', localized: true },
  ],
}
