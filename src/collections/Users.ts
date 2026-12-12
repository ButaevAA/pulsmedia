import type { CollectionAfterChangeHook, CollectionConfig } from 'payload'

import { writeAudit } from '../lib/audit'

export const roles = ['admin', 'editor', 'author'] as const
export type Role = (typeof roles)[number]

const ROLE_LABEL: Record<string, string> = { admin: 'Admin', editor: 'Muharrir', author: 'Muallif' }

/** Rol o‘zgarishi audit jurnaliga yoziladi (kim, kimning, qaysi roldan qaysiga). */
export const userRoleAudit: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (operation !== 'update' || !previousDoc || previousDoc.role === doc.role) return doc
  const from = ROLE_LABEL[previousDoc.role] ?? previousDoc.role
  const to = ROLE_LABEL[doc.role] ?? doc.role
  await writeAudit({ req }, {
    action: 'role_change',
    summary: `Rol o‘zgardi: ${doc.email} — ${from} → ${to}`,
    user: (req.user as { id?: number } | null)?.id ?? null,
    targetUser: doc.id,
    details: { from: previousDoc.role, to: doc.role },
  })
  return doc
}

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
    group: 'Tizim',
  },
  hooks: { afterChange: [userRoleAudit] },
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
