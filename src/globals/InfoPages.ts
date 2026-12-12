import type { Field, GlobalConfig } from 'payload'

import { isEditorOrAdmin } from '../access'
import { revalidateSite } from '../hooks/revalidate'

const head: Field[] = [
  { name: 'title', type: 'text', localized: true, label: 'Sarlavha' },
  { name: 'lead', type: 'textarea', localized: true, label: 'Qisqa tavsif', admin: { description: 'Sarlavha ostida.' } },
]

const paragraphs: Field = {
  name: 'paragraphs',
  type: 'array',
  label: 'Matn',
  labels: { singular: 'Xatboshi', plural: 'Xatboshilar' },
  fields: [{ name: 'text', type: 'textarea', required: true, localized: true, label: 'Xatboshi' }],
}

const seo: Field[] = [
  { name: 'seoTitle', type: 'text', localized: true, label: 'SEO sarlavha' },
  { name: 'seoDescription', type: 'textarea', localized: true, label: 'SEO tavsif' },
]

/**
 * Axborot sahifalari (V26 #/policy, #/corrections, #/contact; PLAN.md 2): matnlar CMSdan, uch tilda.
 * Sarlavha bo‘sh bo‘lgan tilda sahifa 404 va sitemapda yo‘q. Tuzatishlar ro‘yxati materiallardagi
 * “Tuzatish izohi” + “Mazmunli yangilanish” maydonlaridan avtomatik yig‘iladi.
 */
export const InfoPages: GlobalConfig = {
  slug: 'info-pages',
  label: 'Axborot sahifalari',
  admin: { group: 'Sahifalar', description: 'Tahririy siyosat, Tuzatishlar va Aloqa sahifalari matni.' },
  access: { read: () => true, update: isEditorOrAdmin },
  hooks: { afterChange: [async ({ doc }) => (await revalidateSite(), doc)] },
  fields: [
    {
      type: 'tabs',
      tabs: [
        { name: 'policy', label: 'Tahririy siyosat', fields: [...head, paragraphs, ...seo] },
        {
          name: 'corrections',
          label: 'Tuzatishlar',
          description: 'Ro‘yxat nashr qilingan materiallardagi “Tuzatish izohi”dan olinadi (eng yangisi birinchi).',
          fields: [
            ...head,
            { name: 'itemLabel', type: 'text', localized: true, label: 'Qator belgisi', admin: { description: 'Har tuzatish qatori ustida sana oldidan, masalan “aniqlashtirish”.' } },
            { name: 'emptyText', type: 'textarea', localized: true, label: 'Ro‘yxat bo‘sh bo‘lganda matn' },
            ...seo,
          ],
        },
        { name: 'contact', label: 'Aloqa', fields: [...head, paragraphs, ...seo] },
      ],
    },
  ],
}
