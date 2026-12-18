import type { CollectionConfig } from 'payload'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Media', plural: 'Media kutubxonasi' },
  admin: { group: 'Kontent' },
  access: {
    read: () => true,
    create: ({ req }) => !!req.user,
    update: ({ req }) => !!req.user,
    delete: ({ req }) => req.user?.role === 'admin' || req.user?.role === 'editor',
  },
  upload: {
    mimeTypes: ['image/*'],
    focalPoint: true,
    crop: true,
    imageSizes: [
      { name: 'card', width: 640 },
      // Mobil telefonlar (360–430px × DPR 2) uchun: 640 yetmaydi, 1200 esa ortiqcha.
      { name: 'medium', width: 800 },
      { name: 'feature', width: 1200 },
      { name: 'wide', width: 1600 },
      // JSON-LD uchun 16:9, 4:3, 1:1 (PLAN.md 7.9, T4)
      { name: 'ratio16x9', width: 1600, height: 900, position: 'centre' },
      { name: 'ratio4x3', width: 1200, height: 900, position: 'centre' },
      { name: 'ratio1x1', width: 1200, height: 1200, position: 'centre' },
    ],
    formatOptions: { format: 'webp', options: { quality: 82 } },
  },
  fields: [
    { name: 'alt', type: 'text', label: 'Alt matn', required: true, localized: true },
    { name: 'caption', type: 'text', label: 'Izoh', localized: true },
    { name: 'credit', type: 'text', label: 'Kredit / manba' },
    {
      name: 'rights',
      type: 'select',
      label: 'Foydalanish huquqi',
      defaultValue: 'own',
      options: [
        { label: 'O‘zimizniki', value: 'own' },
        { label: 'Litsenziyalangan', value: 'licensed' },
        { label: 'Matbuot materiali', value: 'press' },
        { label: 'CC litsenziya', value: 'cc' },
      ],
    },
    { name: 'isAIIllustration', type: 'checkbox', label: 'AI illustratsiya', defaultValue: false },
    // Kelib chiqish yozuvi (Nashr API’si, docs/editorial-api): API surat haqiqiyligini isbotlay olmaydi —
    // tahririyat tekshirgani va foydalanish asosi shu yerda qayd etiladi; API orqali nashrda majburiy.
    { name: 'sourceUrl', type: 'text', label: 'Surat manbasi (URL)', admin: { description: 'Surat olingan sahifa yoki fayl manzili.' } },
    {
      name: 'imageKind',
      type: 'select',
      label: 'Surat turi',
      options: [
        { label: 'Voqea surati', value: 'event_photo' },
        { label: 'Arxiv surati', value: 'archive_photo' },
      ],
    },
    {
      name: 'provenance',
      type: 'group',
      label: 'Kelib chiqishi tekshiruvi',
      admin: { description: 'Kim tekshirdi, qachon va qaysi asosda foydalanamiz (litsenziya, kelishuv, matbuot materiali).' },
      fields: [
        { name: 'checkedBy', type: 'text', label: 'Tekshirgan (tahririyat)' },
        { name: 'checkedAt', type: 'date', label: 'Tekshirilgan vaqt', admin: { date: { pickerAppearance: 'dayAndTime' } } },
        { name: 'usageBasis', type: 'textarea', label: 'Foydalanish asosi' },
      ],
    },
    {
      name: 'uploadedVia',
      type: 'select',
      label: 'Qayerdan yuklangan',
      defaultValue: 'cms',
      options: [
        { label: 'CMS', value: 'cms' },
        { label: 'Nashr API’si', value: 'editorial_api' },
      ],
      admin: { readOnly: true, position: 'sidebar' },
    },
  ],
}
