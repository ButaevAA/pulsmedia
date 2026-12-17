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
  ],
}
