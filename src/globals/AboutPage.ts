import type { GlobalConfig } from 'payload'

import { isEditorOrAdmin } from '../access'
import { revalidateSite } from '../hooks/revalidate'

/** “Puls haqida” sahifasi (V26 #/about): sarlavha, qisqa tavsif va matn. Asoschi havolasi avtomatik qo‘shiladi. */
export const AboutPage: GlobalConfig = {
  slug: 'about-page',
  label: 'Puls haqida sahifasi',
  admin: { group: 'Sahifalar' },
  access: { read: () => true, update: isEditorOrAdmin },
  hooks: { afterChange: [async ({ doc }) => (await revalidateSite(), doc)] },
  fields: [
    { name: 'title', type: 'text', localized: true, required: true, label: 'Sarlavha' },
    { name: 'lead', type: 'textarea', localized: true, label: 'Qisqa tavsif', admin: { description: 'Sarlavha ostida; oxiriga “Asoschi — …” havolasi qo‘shiladi.' } },
    { name: 'showFounder', type: 'checkbox', defaultValue: true, label: 'Asoschi havolasini ko‘rsatish' },
    { name: 'paragraphs', type: 'array', label: 'Matn', labels: { singular: 'Xatboshi', plural: 'Xatboshilar' }, fields: [{ name: 'text', type: 'textarea', required: true, localized: true, label: 'Xatboshi' }] },
    { name: 'seoTitle', type: 'text', localized: true },
    { name: 'seoDescription', type: 'textarea', localized: true },
  ],
}
