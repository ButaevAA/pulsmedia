import type { GlobalConfig } from 'payload'

import { isEditorOrAdmin } from '../access'
import { revalidateSite } from '../hooks/revalidate'

/** Puls Premium sahifasi (V26 #/premium). To‘lov ulanmagan: sahifa faqat taklif va qiziqish bildirishni ko‘rsatadi. */
export const PremiumPage: GlobalConfig = {
  slug: 'premium-page',
  label: 'Premium sahifasi',
  admin: { group: 'Sahifalar' },
  access: { read: () => true, update: isEditorOrAdmin },
  hooks: { afterChange: [async ({ doc }) => (await revalidateSite(), doc)] },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Bosh qism',
          fields: [
            { name: 'title', type: 'text', localized: true, required: true, label: 'Sarlavha' },
            { name: 'lead', type: 'textarea', localized: true, label: 'Qisqa tavsif' },
            { name: 'image', type: 'upload', relationTo: 'media', label: 'Rasm' },
            { name: 'productsTitle', type: 'text', localized: true, label: '“Mahsulot” bloki sarlavhasi' },
            {
              name: 'products',
              type: 'array',
              label: 'Mahsulotlar',
              labels: { singular: 'Mahsulot', plural: 'Mahsulotlar' },
              fields: [
                { name: 'title', type: 'text', required: true, localized: true, label: 'Nomi' },
                { name: 'text', type: 'textarea', localized: true, label: 'Tavsif' },
                { name: 'link', type: 'text', localized: true, label: 'Havola', admin: { description: 'Sayt ichidagi manzil, masalan /uz/mavzu/islomiy-moliya/.' } },
              ],
            },
          ],
        },
        {
          label: 'Paketlar',
          fields: [
            { name: 'plansTitle', type: 'text', localized: true, label: 'Paketlar sarlavhasi' },
            { name: 'plansLead', type: 'textarea', localized: true, label: 'Paketlar tavsifi' },
            {
              name: 'plans',
              type: 'array',
              label: 'Paketlar',
              labels: { singular: 'Paket', plural: 'Paketlar' },
              fields: [
                { name: 'name', type: 'text', required: true, localized: true, label: 'Nomi' },
                { name: 'text', type: 'textarea', localized: true, label: 'Tavsif' },
                { name: 'features', type: 'array', label: 'Imkoniyatlar', fields: [{ name: 'text', type: 'text', required: true, localized: true }] },
                { name: 'note', type: 'text', localized: true, label: 'Narx izohi' },
                { name: 'featured', type: 'checkbox', label: 'Ajratib ko‘rsatish' },
              ],
            },
            { name: 'materialsTitle', type: 'text', localized: true, label: 'Premium materiallar sarlavhasi' },
          ],
        },
        {
          label: 'Taqqoslash',
          fields: [
            { name: 'compareTitle', type: 'text', localized: true, label: 'Jadval sarlavhasi' },
            { name: 'compareFirstColumn', type: 'text', localized: true, label: 'Birinchi ustun sarlavhasi' },
            {
              name: 'compareRows',
              type: 'array',
              label: 'Qatorlar',
              admin: { description: 'Ustunlar paketlar tartibida. Bitta qiymat kiritilsa, u barcha paketlar ustuniga cho‘ziladi.' },
              fields: [
                { name: 'label', type: 'text', localized: true, label: 'Imkoniyat' },
                { name: 'values', type: 'array', label: 'Qiymatlar', fields: [{ name: 'text', type: 'text', localized: true }] },
              ],
            },
          ],
        },
        {
          label: 'SEO',
          fields: [
            { name: 'seoTitle', type: 'text', localized: true },
            { name: 'seoDescription', type: 'textarea', localized: true },
          ],
        },
      ],
    },
  ],
}
