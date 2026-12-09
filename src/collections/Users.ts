import type { CollectionConfig } from 'payload'

export const roles = ['admin', 'editor', 'author'] as const
export type Role = (typeof roles)[number]

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
    group: 'Tizim',
  },
  auth: {
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
  },
  access: {
    // Foydalanuvchilarni faqat admin boshqaradi; har kim o‘zini ko‘ra oladi.
    create: ({ req }) => req.user?.role === 'admin',
    delete: ({ req }) => req.user?.role === 'admin',
    read: ({ req }) => (req.user?.role === 'admin' ? true : { id: { equals: req.user?.id } }),
    update: ({ req }) => (req.user?.role === 'admin' ? true : { id: { equals: req.user?.id } }),
  },
  fields: [
    { name: 'name', type: 'text', label: 'Ism' },
    {
      name: 'role',
      type: 'select',
      label: 'Rol',
      required: true,
      defaultValue: 'author',
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Muharrir', value: 'editor' },
        { label: 'Muallif', value: 'author' },
      ],
      access: {
        // Rolni faqat admin o‘zgartiradi (o‘z rolini ko‘tarishning oldini oladi).
        update: ({ req }) => req.user?.role === 'admin',
      },
      saveToJWT: true,
    },
  ],
}
