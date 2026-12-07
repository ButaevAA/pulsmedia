import type { CollectionConfig } from 'payload'

import { isAdmin, isEditorOrAdmin } from '../access'

/** 301 yo‘naltirishlar. Slug o‘zgarganda avtomatik qo‘shiladi (PLAN.md 7.1). */
export const Redirects: CollectionConfig = {
  slug: 'redirects',
  labels: { singular: 'Yo‘naltirish', plural: 'Yo‘naltirishlar' },
  admin: { useAsTitle: 'from', group: 'Tizim', defaultColumns: ['from', 'to', 'reason', 'createdAt'] },
  access: { read: () => true, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isAdmin },
  fields: [
    { name: 'from', type: 'text', required: true, unique: true, index: true },
    { name: 'to', type: 'text', required: true },
    { name: 'reason', type: 'select', defaultValue: 'slug', options: ['slug', 'manual', 'unpublish'] },
  ],
}
