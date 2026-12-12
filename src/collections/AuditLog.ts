import type { CollectionConfig } from 'payload'

import { isEditorOrAdmin } from '../access'

export const auditActions = [
  { label: 'Tasdiqlandi', value: 'approve' },
  { label: 'Nashr qilindi', value: 'publish' },
  { label: 'Istisno bilan nashr (barcha tillarsiz)', value: 'publish_exception' },
  { label: 'Nashrdan olindi', value: 'unpublish' },
  { label: 'Slug / manzil o‘zgardi (301)', value: 'slug_change' },
  { label: 'Rejalashtirilgan nashr bajarilmadi', value: 'schedule_failed' },
  { label: 'Foydalanuvchi roli o‘zgardi', value: 'role_change' },
] as const

const localeOptions = [
  { label: 'UZ', value: 'uz' },
  { label: 'RU', value: 'ru' },
  { label: 'EN', value: 'en' },
]

/**
 * Audit jurnali (PLAN.md 6, 7.5): faqat server hook’lari yozadi; hech kim tahrirlay yoki o‘chira olmaydi.
 * O‘qish — muharrir va admin.
 */
export const AuditLog: CollectionConfig = {
  slug: 'audit-log',
  labels: { singular: 'Audit yozuvi', plural: 'Audit jurnali' },
  admin: {
    useAsTitle: 'summary',
    group: 'Tizim',
    defaultColumns: ['summary', 'action', 'user', 'createdAt'],
    description: 'Tasdiq, nashr, istisno, nashrdan olish, manzil o‘zgarishi va rollar tarixi. Yozuvlar avtomatik qo‘shiladi.',
  },
  access: {
    read: isEditorOrAdmin,
    // Faqat hook’lar (Local API) yozadi; REST/GraphQL/admin orqali yaratish, tahrir va o‘chirish yopiq.
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  defaultSort: '-createdAt',
  fields: [
    { name: 'action', type: 'select', label: 'Amal', required: true, index: true, options: auditActions.map((a) => ({ ...a })), admin: { readOnly: true } },
    { name: 'summary', type: 'text', label: 'Qisqacha', admin: { readOnly: true } },
    { name: 'user', type: 'relationship', relationTo: 'users', label: 'Kim', admin: { readOnly: true } },
    { name: 'article', type: 'relationship', relationTo: 'articles', label: 'Material', index: true, admin: { readOnly: true } },
    { name: 'targetUser', type: 'relationship', relationTo: 'users', label: 'Foydalanuvchi (rol o‘zgarishi)', admin: { readOnly: true } },
    { name: 'reason', type: 'textarea', label: 'Sabab', admin: { readOnly: true } },
    { name: 'localesPublished', type: 'select', hasMany: true, label: 'Nashr qilingan tillar', options: localeOptions, admin: { readOnly: true } },
    { name: 'localesMissing', type: 'select', hasMany: true, label: 'Nashr qilinmagan tillar', options: localeOptions, admin: { readOnly: true } },
    { name: 'fromUrl', type: 'text', label: 'Eski manzil', admin: { readOnly: true } },
    { name: 'toUrl', type: 'text', label: 'Yangi manzil', admin: { readOnly: true } },
    { name: 'details', type: 'json', label: 'Tafsilotlar', admin: { readOnly: true } },
  ],
}
