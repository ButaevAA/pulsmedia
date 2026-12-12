import { APIError } from 'payload'
import type { CollectionConfig } from 'payload'

import { hookOnlyField, isEditorOrAdmin } from '../access'
import { datasetImportHandler } from '../lib/dataset-versions'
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
  // CSV import (addendum 6): POST /api/datasets/:id/import — muharrir, admin, muallif (faqat qoralama versiya yaratadi).
  endpoints: [{ path: '/:id/import', method: 'post', handler: datasetImportHandler }],
  hooks: {
    // Versiyalar tarix: versiyasi bor to‘plam o‘chirilmaydi (aniq xabar bilan; aks holda baza FK xatosi).
    beforeDelete: [
      async ({ id, req }) => {
        const n = await req.payload.count({ collection: 'dataset-versions', where: { dataset: { equals: id } }, req, overrideAccess: true })
        if (n.totalDocs) throw new APIError('Bu to‘plamning versiyalar tarixi bor, shuning uchun o‘chirilmaydi. Uni “ichki” litsenziyaga o‘tkazib yashiring.', 400)
      },
    ],
    afterChange: [async ({ doc }) => (await revalidateSite(), doc)], afterDelete: [async ({ doc }) => (await revalidateSite(), doc)],
  },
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
    {
      name: 'currentVersion',
      type: 'relationship',
      relationTo: 'dataset-versions',
      label: 'Joriy versiya',
      access: { create: hookOnlyField, update: hookOnlyField },
      admin: { readOnly: true, position: 'sidebar', description: 'Versiya tasdiqlanganda avtomatik. Bo‘sh bo‘lsa sayt eski “Qatorlar” qiymatlarini ko‘rsatadi.' },
    },
    {
      name: 'importUi',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: '/components/admin/DatasetImport#DatasetImport' } },
    },
    {
      name: 'license',
      type: 'select',
      required: true,
      defaultValue: 'cc-by-4.0',
      label: 'Litsenziya',
      options: [
        { label: 'CC BY 4.0 (ochiq)', value: 'cc-by-4.0' },
        { label: 'Cheklangan (saytda chiqmaydi)', value: 'restricted' },
        { label: 'Ichki (saytda chiqmaydi)', value: 'internal' },
      ],
      admin: { position: 'sidebar', description: 'Cheklangan va ichki to‘plamlar public ro‘yxat, sahifa, CSV va JSON’da ko‘rinmaydi.' },
    },
    { name: 'coverage', type: 'text', localized: true, label: 'Qamrov', admin: { description: 'Masalan: O‘zbekiston tijorat banklari, 2023–2026.' } },
    { name: 'limitations', type: 'textarea', localized: true, label: 'Cheklovlar', admin: { description: 'Ma’lumotdan foydalanishdagi cheklov va izohlar.' } },
    {
      name: 'derived',
      type: 'array',
      label: 'Hisoblanadigan ko‘rsatkichlar',
      admin: {
        description:
          'Saytda o‘qish paytida hisoblanadi (bazada saqlanmaydi). yoy: (x[t] / x[bir yil oldin] − 1) × 100, % (choraklikda 4, oylikda 12 davr oldin). ' +
          'share: tashkilot qiymati / shu davrdagi barcha tashkilotlar yig‘indisi × 100, % (birorta qiymat noma’lum bo‘lsa — bo‘sh). ' +
          'pp-change: x[t] − x[t−1], foiz punkti — faqat birligi foiz bo‘lgan to‘plamda. Hammasi shu to‘plam ichida: turli birlik yoki davr turi aralashmaydi.',
      },
      fields: [
        { name: 'label', type: 'text', required: true, localized: true, label: 'Nomi' },
        {
          name: 'kind',
          type: 'select',
          required: true,
          label: 'Formula',
          options: [
            { label: 'Yillik o‘zgarish, % (yoy)', value: 'yoy' },
            { label: 'Ulush, % (share)', value: 'share' },
            { label: 'Foiz punkti o‘zgarishi (pp-change)', value: 'pp-change' },
          ],
        },
        { name: 'organization', type: 'relationship', relationTo: 'organizations', label: 'Tashkilot', admin: { description: 'Bo‘sh bo‘lsa — har bir tashkilot uchun.' } },
        { name: 'unit', type: 'text', label: 'Birlik', admin: { description: 'Bo‘sh bo‘lsa: yoy/share — %, pp-change — f.p.' } },
      ],
    },
    { name: 'dataUpdatedAt', type: 'date', required: true, label: 'Ma’lumot yangilangan sana', admin: { date: { pickerAppearance: 'dayOnly' } } },
    { name: 'order', type: 'number', defaultValue: 0, label: 'Tartib', admin: { description: 'Kichigi birinchi; birinchisi /data/ sahifasida standart.' } },
    { name: 'seoTitle', type: 'text', localized: true },
    { name: 'seoDescription', type: 'textarea', localized: true },
  ],
}
