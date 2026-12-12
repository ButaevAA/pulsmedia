import type { CollectionConfig } from 'payload'

import { articleCreate, articleUpdate, editorFieldOnly, hookOnlyField, loggedInField, publishedOrLoggedIn } from '../access'
import { articleAfterChange, articleAuditAfterChange, articleBeforeChange, articleBeforeValidate, articlePath, editorialReviewGuard, publishExceptionGuard } from '../hooks/articles'
import { indexNowAfterChange, indexNowAfterDelete, indexNowBeforeChange, indexNowBeforeDelete } from '../hooks/indexnow'
import { previewLocale, previewURL } from '../lib/preview'
import { contentFormats } from '../lib/content'
import { REVIEW_NOTE_MIN, reviewScoreValid, SCORE_MIN } from '../lib/quality-gate'
import { EXCEPTION_REASON_MIN } from '../lib/workflow'

/**
 * Material (PLAN.md 5, 7.4): umumiy qatlam + har til varianti (localized).
 * Nashr: Draft → Tahrirda → Tasdiqlangan → Rejalashtirilgan / Nashr qilingan.
 * Nashrga tayyorlik serverda tekshiriladi (qo‘lda ham, rejalashtirilgan nashrda ham).
 */
export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: { singular: 'Material', plural: 'Materiallar' },
  admin: {
    useAsTitle: 'title',
    group: 'Kontent',
    defaultColumns: ['title', 'section', 'format', 'workflow', '_status', 'publishedAt'],
    listSearchableFields: ['title', 'lead'],
    // Jonli ko‘rinish: tahrir paytida sayt sahifasi yonma-yon (autosave bilan yangilanadi).
    livePreview: {
      url: async ({ data, locale, req }) => {
        const lang = previewLocale(locale)
        const sectionId = data?.section && typeof data.section === 'object' ? data.section.id : data?.section
        const section = sectionId ? await req.payload.findByID({ collection: 'sections', id: sectionId, depth: 0, req }).catch(() => null) : null
        return previewURL(articlePath(lang, section?.key, data?.slug) ?? `/${lang}/`)
      },
    },
  },
  versions: {
    drafts: { autosave: { interval: 2000 }, schedulePublish: true },
    maxPerDoc: 100,
  },
  access: {
    read: publishedOrLoggedIn,
    // Rollar (PLAN.md 6): muallif — o‘z draftlari; muharrir va admin — tasdiq, nashr, rejalashtirish.
    create: articleCreate,
    update: articleUpdate,
    delete: ({ req }) => (req.user as { role?: string } | null)?.role === 'admin',
  },
  // Kengaytirish oson bo‘lishi uchun har bosqich — alohida funksiyalar ro‘yxati (masalan, IndexNow afterChange’ga qo‘shiladi).
  hooks: {
    beforeValidate: [articleBeforeValidate],
    beforeChange: [articleBeforeChange, indexNowBeforeChange],
    afterChange: [articleAfterChange, articleAuditAfterChange, indexNowAfterChange],
    beforeDelete: [indexNowBeforeDelete],
    afterDelete: [indexNowAfterDelete],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Kontent',
          fields: [
            { name: 'title', type: 'text', label: 'Sarlavha', localized: true, admin: { description: 'Voqeaning mohiyatini aytadigan sarlavha.' } },
            { name: 'lead', type: 'textarea', label: 'Qisqa kirish (lead)', localized: true },
            {
              name: 'keyPoints',
              type: 'array',
              label: 'Asosiy fikrlar',
              localized: true,
              fields: [{ name: 'text', type: 'text', required: true }],
            },
            { name: 'body', type: 'richText', label: 'Matn', localized: true, admin: { description: 'Manbalar matn ichida tabiiy havola bilan: “… deb yozmoqda Finextra”.' } },
            { name: 'cover', type: 'upload', relationTo: 'media', label: 'Muqova' },
            {
              name: 'related',
              type: 'array',
              label: 'O‘qishni davom ettiring',
              maxRows: 3,
              admin: { description: 'Maqola oxiridagi tavsiyalar (ixtiyoriy). Bo‘sh qolsa, umumiy mavzular bo‘yicha avtomatik tanlanadi.' },
              fields: [
                { name: 'article', type: 'relationship', relationTo: 'articles', required: true, label: 'Material' },
                { name: 'reason', type: 'text', localized: true, label: 'Sabab (masalan: “Karta xavfsizligi sozlamalari”)' },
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
              access: { create: editorFieldOnly, update: editorFieldOnly },
              hooks: { beforeValidate: [publishExceptionGuard] },
              admin: { description: 'Faqat muharrir yoki admin. Nashr va sabab audit jurnaliga yoziladi.' },
              fields: [
                { name: 'enabled', type: 'checkbox', label: 'Istisno qilish' },
                { name: 'reason', type: 'textarea', label: `Sabab (majburiy, kamida ${EXCEPTION_REASON_MIN} belgi)` },
              ],
            },
          ],
        },
        {
          label: 'SEO va ulashish',
          fields: [
            { name: 'slug', type: 'text', label: 'Slug', localized: true, index: true, admin: { description: 'Bo‘sh qoldirilsa sarlavhadan yaratiladi (ASCII).' } },
            { name: 'seoTitle', type: 'text', label: 'SEO title', localized: true, admin: { description: 'Bo‘sh bo‘lsa sarlavha ishlatiladi. Uzunlik — faqat maslahat.' } },
            { name: 'seoDescription', type: 'textarea', label: 'Meta description', localized: true, admin: { description: 'Bo‘sh bo‘lsa lead ishlatiladi.' } },
            { name: 'ogTitle', type: 'text', label: 'OG title', localized: true },
            { name: 'ogDescription', type: 'textarea', label: 'OG description', localized: true },
            { name: 'ogImage', type: 'upload', relationTo: 'media', label: 'Ulashish rasmi', localized: true },
            {
              name: 'robots',
              type: 'group',
              label: 'Indekslash',
              access: { create: editorFieldOnly, update: editorFieldOnly },
              fields: [
                { name: 'noindex', type: 'checkbox', label: 'noindex (nashrni to‘xtatadi)' },
                { name: 'nosnippet', type: 'checkbox', label: 'nosnippet (nashrni to‘xtatadi)' },
              ],
            },
          ],
        },
        {
          label: 'Muallif va manbalar',
          fields: [
            { name: 'authors', type: 'relationship', relationTo: 'authors', hasMany: true, label: 'Muallif(lar)', admin: { description: 'Bylinedagi haqiqiy muallif yoki Puls tahririyati.' } },
            { name: 'editor', type: 'relationship', relationTo: 'authors', label: 'Muharrir' },
            {
              name: 'approvedBy',
              type: 'relationship',
              relationTo: 'users',
              label: 'Nashrga tasdiqlagan',
              // Faqat server yozadi: “Tasdiqlangan”ga o‘tkazgan foydalanuvchi; tasdiqdan chiqsa tozalanadi.
              access: { create: hookOnlyField, update: hookOnlyField },
              admin: { readOnly: true, description: 'Avtomatik: materialni “Tasdiqlangan” holatiga o‘tkazgan muharrir.' },
            },
            { name: 'approvedAt', type: 'date', label: 'Tasdiqlangan vaqt', access: { create: hookOnlyField, update: hookOnlyField }, admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
            {
              name: 'sources',
              type: 'array',
              label: 'Manbalar (ichki metama’lumot)',
              fields: [
                { name: 'name', type: 'text', label: 'Nashr / tashkilot', required: true },
                { name: 'url', type: 'text', label: 'URL', required: true },
                { name: 'publishedAt', type: 'date', label: 'Manba sanasi' },
                { name: 'checkedAt', type: 'date', label: 'Tekshirilgan' },
              ],
            },
            {
              name: 'facts',
              type: 'array',
              label: 'Muhim faktlar va raqamlar',
              fields: [
                { name: 'claim', type: 'text', label: 'Fakt / raqam', localized: true },
                { name: 'claimType', type: 'select', defaultValue: 'fact', options: [
                  { label: 'Fakt', value: 'fact' },
                  { label: 'Fikr', value: 'opinion' },
                  { label: 'Taxmin', value: 'estimate' },
                  { label: 'Kompaniya bayonoti', value: 'statement' },
                ] },
                { name: 'period', type: 'text', label: 'Davr' },
                { name: 'unit', type: 'text', label: 'Birlik' },
                { name: 'baseline', type: 'text', label: 'Taqqoslash bazasi' },
                { name: 'sourceUrl', type: 'text', label: 'Manba URL' },
                { name: 'checkedAt', type: 'date', label: 'Tekshirilgan' },
                { name: 'verified', type: 'checkbox', label: 'Tahririyat tasdiqladi' },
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
              // Ichki QA (ballar, sabablar): faqat admin panel; public API’da ko‘rinmaydi.
              access: { read: loggedInField },
              admin: {
                readOnly: true,
                description: 'Har saqlashda serverda yangilanadi: Tayyor / Tuzatish kerak / Tekshirish kerak, har til uchun SEO va GEO bali.',
                components: { Field: '/components/admin/ReadinessField#ReadinessField' },
              },
            },
            {
              name: 'editorialReview',
              type: 'group',
              label: 'Tahrirchi bahosi (SEO/GEO)',
              localized: true,
              // Avtomatik ball readiness ichida, tahrirchi bahosi shu yerda — alohida saqlanadi (addendum 4.4).
              access: { read: loggedInField, create: editorFieldOnly, update: editorFieldOnly },
              hooks: { beforeValidate: [editorialReviewGuard] },
              admin: {
                description: `Faqat muharrir yoki admin; har til uchun alohida (tepadagi til almashtirgich). Avtomatik ball ${SCORE_MIN} dan past bo‘lsa, ${SCORE_MIN}+ baho va izoh (kamida ${REVIEW_NOTE_MIN} belgi) nashrga ruxsat beradi — “override” sifatida jurnalga yoziladi. Critical blocker’larni bekor qilmaydi.`,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'seoScore', type: 'number', label: 'SEO bahosi (0–10)', min: 0, max: 10, validate: reviewScoreValid, admin: { step: 0.5, width: '50%' } },
                    { name: 'geoScore', type: 'number', label: 'GEO bahosi (0–10)', min: 0, max: 10, validate: reviewScoreValid, admin: { step: 0.5, width: '50%' } },
                  ],
                },
                { name: 'notes', type: 'textarea', label: 'Izoh (nima tekshirildi, nega shu baho)' },
                { name: 'majorIssue', type: 'checkbox', label: 'Jiddiy faktik xato aniqlangan (nashrni to‘xtatadi)' },
                {
                  type: 'row',
                  fields: [
                    { name: 'reviewedBy', type: 'relationship', relationTo: 'users', label: 'Baholagan', access: { create: hookOnlyField, update: hookOnlyField }, admin: { readOnly: true, width: '50%' } },
                    { name: 'reviewedAt', type: 'date', label: 'Baholangan vaqt', access: { create: hookOnlyField, update: hookOnlyField }, admin: { readOnly: true, width: '50%', date: { pickerAppearance: 'dayAndTime' } } },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    // Yon panel
    { name: 'section', type: 'relationship', relationTo: 'sections', label: 'Bo‘lim', admin: { position: 'sidebar' } },
    { name: 'format', type: 'select', label: 'Janr', options: contentFormats.map((f) => ({ label: f.label, value: f.value })), admin: { position: 'sidebar' } },
    { name: 'rubric', type: 'select', label: 'Rubrika', options: [{ label: 'Raqamda', value: 'raqamda' }], admin: { position: 'sidebar' } },
    { name: 'topics', type: 'relationship', relationTo: 'topics', hasMany: true, label: 'Mavzular', admin: { position: 'sidebar' } },
    { name: 'organizations', type: 'relationship', relationTo: 'organizations', hasMany: true, label: 'Tashkilotlar', admin: { position: 'sidebar' } },
    { name: 'isPremium', type: 'checkbox', label: 'Premium', admin: { position: 'sidebar' } },
    {
      name: 'workflow',
      type: 'select',
      label: 'Tahririy holat',
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Tahrirda', value: 'in_review' },
        { label: 'Tasdiqlangan', value: 'approved' },
      ],
      // O‘tish qoidalari serverda (src/lib/workflow.ts, articleBeforeChange): muallif — Draft → Tahrirda; tasdiq — muharrir/admin.
      admin: { position: 'sidebar', description: 'Draft → Tahrirda → Tasdiqlangan → Rejalashtirilgan / Nashr qilingan.' },
    },
    { name: 'publishedAt', type: 'date', label: 'Nashr vaqti', timezone: true, admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } } },
    {
      name: 'dateOnly',
      type: 'checkbox',
      label: 'Faqat sanani ko‘rsatish',
      defaultValue: false,
      admin: { position: 'sidebar', description: 'Manba faqat sanani bergan bo‘lsa: vaqt ko‘rsatilmaydi.' },
    },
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
    { name: 'firstPublishedAt', type: 'date', label: 'Birinchi nashr', admin: { position: 'sidebar', readOnly: true } },
    { name: 'contentUpdatedAt', type: 'date', label: 'Mazmunli yangilanish', admin: { position: 'sidebar', description: 'Faqat haqiqiy yangilanishda (dateModified, lastmod).', date: { pickerAppearance: 'dayAndTime' } }, timezone: true },
    { name: 'correctionNote', type: 'textarea', label: 'Tuzatish izohi', localized: true, admin: { position: 'sidebar' } },
    { name: 'readingTime', type: 'number', label: 'O‘qish (daq., avtomatik)', localized: true, admin: { position: 'sidebar', readOnly: true } },
    {
      name: 'readingTimeOverride',
      type: 'number',
      label: 'O‘qish vaqti (qo‘lda)',
      min: 1,
      admin: { position: 'sidebar', description: 'Bo‘sh bo‘lsa, matn uzunligidan hisoblanadi.' },
    },
    { name: 'createdBy', type: 'relationship', relationTo: 'users', admin: { position: 'sidebar', readOnly: true } },
  ],
}
