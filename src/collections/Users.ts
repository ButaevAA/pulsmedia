import { APIError, type CollectionAfterChangeHook, type CollectionBeforeChangeHook, type CollectionBeforeLoginHook, type CollectionConfig } from 'payload'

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

/**
 * Birinchi foydalanuvchi (/admin “Create first user”) har doim admin bo‘ladi.
 * Aks holda rol standart “author” bo‘lib qoladi va CMS’da hech kim nashr qila olmaydi.
 */
export const firstUserIsAdmin: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== 'create') return data
  const { totalDocs } = await req.payload.count({ collection: 'users', overrideAccess: true, req })
  return totalDocs === 0 ? { ...data, role: 'admin' } : data
}

/** Servis hisobi (Nashr API’si) CMS’ga parol bilan kira olmaydi: u faqat API kaliti orqali ishlaydi. */
export const serviceAccountNoLogin: CollectionBeforeLoginHook = ({ user }) => {
  if ((user as { serviceAccount?: boolean } | null)?.serviceAccount) throw new APIError('Bu servis hisobi: CMS’ga kirish yopiq.', 403)
  return user
}

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
    group: 'Tizim',
  },
  hooks: { beforeChange: [firstUserIsAdmin], afterChange: [userRoleAudit], beforeLogin: [serviceAccountNoLogin] },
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
    {
      // Nashr API’si servis hisobi (masalan, Hamdam): CMS’ga kira olmaydi, faqat API kaliti bilan ishlaydi.
      name: 'serviceAccount',
      type: 'checkbox',
      label: 'Servis hisobi (API)',
      defaultValue: false,
      access: { create: ({ req }) => req.user?.role === 'admin', update: ({ req }) => req.user?.role === 'admin' },
      admin: { position: 'sidebar', description: 'Belgilansa, parol bilan kirish yopiladi. Kalitlar: Tizim → API kalitlari.' },
    },
  ],
}
