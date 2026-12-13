import type { CollectionConfig } from 'payload'

import { editorFieldOnly, isEditorOrAdmin, loggedInField, publishedOrLoggedIn } from '../access'
import { digestAfterChange, digestBeforeChange, digestBeforeValidate } from '../hooks/digests'
import { isValidDate } from '../lib/digest-readiness'
import { previewLocale, previewURL } from '../lib/preview'
import { digestHref, type DigestKind } from '../lib/routes'

/**
 * Dayjest nashri: Tongi Puls (ertalab) va Kechki Puls (kechqurun). Har nashr sanaga bog‘langan,
 * tartiblangan bandlardan iborat (material + shu nashr uchun yozilgan sarlavha, qisqa mazmun, kontekst).
 * Nashr qoidasi materiallarnikiga o‘xshash: har til alohida “Tayyor”, odatda uch til birga.
 */
export const Digests: CollectionConfig = {
  slug: 'digests',
  labels: { singular: 'Dayjest', plural: 'Dayjestlar' },
  admin: {
    useAsTitle: 'edition',
    group: 'Kontent',
    defaultColumns: ['edition', 'kind', 'date', '_status', 'publishedAt'],
    livePreview: {
      url: ({ data, locale }) => {
        const lang = previewLocale(locale)
        return previewURL(data?.kind && data?.date ? digestHref(lang, data.kind as DigestKind, data.date) : digestHref(lang))
      },
    },
  },
  versions: {
    drafts: { autosave: { interval: 2000 }, schedulePublish: true },
    maxPerDoc: 50,
  },
  access: {
    read: publishedOrLoggedIn,
    // Dayjestni muharrir yig‘adi (mualliflar materiallar orqali qatnashadi).
    create: isEditorOrAdmin,
    update: isEditorOrAdmin,
    delete: ({ req }) => (req.user as { role?: string } | null)?.role === 'admin',
  },
  hooks: {
    beforeValidate: [digestBeforeValidate],
    beforeChange: [digestBeforeChange],
    afterChange: [digestAfterChange],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Nashr',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'kind',
                  type: 'select',
                  label: 'Nashr turi',
                  required: true,
                  defaultValue: 'morning',
                  options: [
                    { label: 'Tongi Puls', value: 'morning' },
                    { label: 'Kechki Puls', value: 'evening' },
                  ],
                },
                {
                  name: 'date',
                  type: 'text',
                  label: 'Nashr sanasi',
                  required: true,
                  index: true,
                  validate: (v: unknown) => isValidDate(v as string) || 'Sana YYYY-MM-DD ko‘rinishida bo‘lishi kerak (masalan, 2026-11-28).',
                  admin: { description: 'YYYY-MM-DD, Toshkent vaqti bo‘yicha. Manzil: /uz/dayjest/tongi/2026-11-28/' },
                },
              ],
            },
            {
              name: 'items',
              type: 'array',
              label: 'Bandlar',
              minRows: 1,
              labels: { singular: 'Band', plural: 'Bandlar' },
              admin: { description: 'Tartib — saytdagi tartib. Sarlavha va qisqa mazmun shu nashr uchun yoziladi (material sarlavhasidan farq qilishi mumkin).' },
              fields: [
                { name: 'article', type: 'relationship', relationTo: 'articles', required: true, label: 'Material' },
                { name: 'title', type: 'text', label: 'Sarlavha', localized: true },
                { name: 'summary', type: 'textarea', label: 'Qisqa mazmun', localized: true },
                { name: 'context', type: 'text', label: 'Kontekst', localized: true, admin: { description: 'Masalan: “Ertalabki saralash.”' } },
              ],
            },
          ],
        },
        {
          label: 'Tillar',
          fields: [
            {
              name: 'translationStatus',
              type: 'select',
              label: 'Ushbu til holati',
              localized: true,
              defaultValue: 'missing',
              options: [
                { label: 'Yo‘q', value: 'missing' },
                { label: 'Draft', value: 'draft' },
                { label: 'Tahrirda', value: 'review' },
                { label: 'Tayyor', value: 'ready' },
              ],
              admin: { description: 'Har til uchun alohida. Faqat “Tayyor” tillar nashr qilinadi.' },
            },
            {
              name: 'publishException',
              type: 'group',
              label: 'Istisno: barcha tillarsiz nashr',
              // Sabab — ichki tahririy izoh: anonim REST/GraphQL’da ko‘rinmasin (PR 14 xavfsizlik tekshiruvi).
              access: { read: loggedInField, update: editorFieldOnly },
              fields: [
                { name: 'enabled', type: 'checkbox', label: 'Istisno qilish' },
                { name: 'reason', type: 'textarea', label: 'Sabab (majburiy)' },
              ],
            },
          ],
        },
        {
          label: 'Nashrga tayyorlik',
          fields: [
            {
              name: 'readiness',
              type: 'json',
              label: 'Oxirgi tekshiruv natijasi',
              // Ichki QA natijasi (istisno sababini ham o‘z ichiga oladi) — faqat tizimga kirganlar uchun.
              access: { read: loggedInField },
              admin: {
                readOnly: true,
                description: 'Har saqlashda serverda yangilanadi: Tayyor / Tuzatish kerak / Tekshirish kerak.',
                components: { Field: '/components/admin/ReadinessField#ReadinessField' },
              },
            },
          ],
        },
      ],
    },
    // Yon panel
    {
      name: 'edition',
      type: 'text',
      label: 'Nashr kaliti',
      unique: true,
      index: true,
      admin: { position: 'sidebar', readOnly: true, description: 'Sana va turdan avtomatik: 2026-11-28-morning.' },
    },
    { name: 'publishedAt', type: 'date', label: 'Nashr vaqti', admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } } },
    {
      name: 'liveLocales',
      type: 'select',
      hasMany: true,
      label: 'Nashr qilingan tillar',
      index: true,
      options: [
        { label: 'UZ', value: 'uz' },
        { label: 'RU', value: 'ru' },
        { label: 'EN', value: 'en' },
      ],
      admin: { position: 'sidebar', readOnly: true, description: 'Nashrga tayyorlik tekshiruvidan avtomatik.' },
    },
  ],
}
