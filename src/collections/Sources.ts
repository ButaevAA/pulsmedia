import type { Access, CollectionConfig } from 'payload'

import { isAdmin, isLoggedIn } from '../access'
import { sourceBeforeValidate } from '../hooks/sources'

const authorOrAbove: Access = ({ req }) => ['admin', 'editor', 'author'].includes((req.user as { role?: string } | null)?.role ?? '')

/**
 * Manbalar (PLAN.md 12.3 PR 8, addendum 4.3, 12): materiallar va faktlar tayanadigan hujjatlar bitta jadvalda.
 * Ichki ma’lumot: o‘qish faqat tizimga kirganlarga; public sahifalar manbani material ichidagi nom + URL’dan ko‘rsatadi.
 * URL normalizatsiya qilinadi (bo‘shliq, oxirgi “/”) va yagona.
 */
export const Sources: CollectionConfig = {
  slug: 'sources',
  labels: { singular: 'Manba', plural: 'Manbalar' },
  admin: {
    useAsTitle: 'displayName',
    group: 'Kontent',
    defaultColumns: ['displayName', 'kind', 'sourceType', 'documentDate', 'lastCheckedAt'],
    listSearchableFields: ['name', 'title', 'url'],
    description: 'Birlamchi va ikkilamchi manbalar. Materialda nom + URL yozilsa, saqlashda shu ro‘yxatga avtomatik bog‘lanadi.',
  },
  access: {
    read: isLoggedIn,
    create: authorOrAbove,
    update: authorOrAbove,
    delete: isAdmin,
  },
  hooks: { beforeValidate: [sourceBeforeValidate] },
  fields: [
    { name: 'name', type: 'text', required: true, label: 'Nashr / tashkilot', admin: { description: 'Masalan: Markaziy bank, Finextra.' } },
    { name: 'title', type: 'text', label: 'Hujjat nomi', admin: { description: 'Press-reliz, qaror, hisobot yoki maqola sarlavhasi.' } },
    {
      name: 'url',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: 'URL',
      admin: { description: 'Asl hujjat manzili. Saqlashda bo‘shliqlar va oxirgi “/” olib tashlanadi; bir URL — bitta manba.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          type: 'select',
          label: 'Manba darajasi',
          defaultValue: 'secondary',
          options: [
            { label: 'Birlamchi (rasmiy / asl hujjat)', value: 'primary' },
            { label: 'Ikkilamchi (boshqa nashr orqali)', value: 'secondary' },
          ],
          admin: { description: 'Birlamchi: regulyator, davlat organi, kompaniyaning o‘z sayti, statistika.' },
        },
        {
          name: 'sourceType',
          type: 'select',
          label: 'Manba turi',
          options: [
            { label: 'Regulyator', value: 'regulator' },
            { label: 'Davlat organi', value: 'government' },
            { label: 'Bank', value: 'bank' },
            { label: 'Kompaniya', value: 'company' },
            { label: 'Statistika', value: 'statistics' },
            { label: 'OAV', value: 'media' },
            { label: 'Tadqiqot', value: 'research' },
            { label: 'Boshqa', value: 'other' },
          ],
        },
      ],
    },
    { name: 'organization', type: 'relationship', relationTo: 'organizations', label: 'Tashkilot', admin: { description: 'Manba egasi (ixtiyoriy): bank, regulyator, kompaniya.' } },
    {
      type: 'row',
      fields: [
        { name: 'documentDate', type: 'date', label: 'Hujjat sanasi', admin: { date: { pickerAppearance: 'dayOnly' } } },
        {
          name: 'language',
          type: 'select',
          label: 'Hujjat tili',
          options: [
            { label: 'O‘zbekcha', value: 'uz' },
            { label: 'Ruscha', value: 'ru' },
            { label: 'Inglizcha', value: 'en' },
            { label: 'Boshqa', value: 'other' },
          ],
        },
        { name: 'lastCheckedAt', type: 'date', label: 'Oxirgi tekshiruv', admin: { description: 'Havola ochilib, mazmuni tekshirilgan sana.', date: { pickerAppearance: 'dayOnly' } } },
      ],
    },
    { name: 'notes', type: 'textarea', label: 'Izoh (ichki)' },
    {
      name: 'displayName',
      type: 'text',
      label: 'Ro‘yxatdagi nom',
      admin: { readOnly: true, position: 'sidebar', description: 'Avtomatik: nashr — hujjat nomi (yoki URL).' },
    },
  ],
}
