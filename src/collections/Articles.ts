import type { CollectionConfig } from 'payload'

import { articleCreate, articleUpdate, editorFieldOnly, hookOnlyField, loggedInField, publishedOrLoggedIn } from '../access'
import { articleAfterChange, articleAuditAfterChange, articleBeforeChange, articleBeforeValidate, articlePath, editorialReviewGuard, publishExceptionGuard } from '../hooks/articles'
import { articleEntitySuggestBeforeChange } from '../hooks/entities'
import { articleSourceRefsBeforeChange } from '../hooks/sources'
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
    beforeChange: [articleSourceRefsBeforeChange, articleBeforeChange, indexNowBeforeChange, articleEntitySuggestBeforeChange],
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
              // Tadqiqot formati (PLAN.md 12.3 PR 9, addendum 5 “Research”): faqat format = Tadqiqot bo‘lganda ko‘rinadi.
              type: 'collapsible',
              label: 'Tadqiqot ma’lumotlari',
              admin: { condition: (data) => data?.format === 'research' },
              fields: [
                { name: 'methodology', type: 'textarea', localized: true, label: 'Metodika', admin: { condition: (data) => data?.format === 'research' } },
                { name: 'period', type: 'text', label: 'Davr', admin: { condition: (data) => data?.format === 'research', description: 'Masalan: 2024-yil I–IV chorak.' } },
                { name: 'limitations', type: 'textarea', localized: true, label: 'Cheklovlar', admin: { condition: (data) => data?.format === 'research' } },
                { name: 'datasets', type: 'relationship', relationTo: 'datasets', hasMany: true, label: 'Datasetlar', admin: { condition: (data) => data?.format === 'research' } },
              ],
            },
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
              // Sabab — ichki tahririy izoh: anonim REST/GraphQL’da ko‘rinmasin (PR 14 xavfsizlik tekshiruvi).
              access: { read: loggedInField, create: editorFieldOnly, update: editorFieldOnly },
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
              // Kalit iboralar (Nashr API’si): JSON-LD `keywords`; sahifa dizayniga ta’sir qilmaydi.
              name: 'keywords',
              type: 'array',
              label: 'Kalit iboralar',
              localized: true,
              fields: [{ name: 'value', type: 'text', required: true }],
            },
            {
              type: 'collapsible',
              label: 'GEO: savol va entity’lar',
              admin: { initCollapsed: false, description: 'Material qaysi savolga javob beradi va kim haqida (addendum 4.3). Faqat ichki: sahifada ko‘rinmaydi.' },
              fields: [
                {
                  name: 'intent',
                  type: 'textarea',
                  label: 'Asosiy savol / intent',
                  localized: true,
                  admin: { description: 'O‘quvchi yoki qidiruv beradigan savol, tabiiy tilda. Masalan: “Markaziy bank asosiy stavkani o‘zgartirdimi?”' },
                },
                {
                  name: 'targetEntities',
                  type: 'relationship',
                  relationTo: 'organizations',
                  hasMany: true,
                  label: 'Asosiy entity’lar',
                  admin: { description: 'Material asosan kim haqida (bank, regulyator, kompaniya).' },
                },
                {
                  name: 'relatedEntities',
                  type: 'relationship',
                  relationTo: 'organizations',
                  hasMany: true,
                  label: 'Bog‘liq entity’lar',
                  admin: { description: 'Matnda tilga olingan, lekin asosiy bo‘lmagan tashkilotlar.' },
                },
                {
                  // Bilimlar bazasi (PR 9): saqlashda matndan topilgan, bog‘lanmagan tashkilotlar. Faqat taklif — avtomatik bog‘lanmaydi.
                  name: 'entitySuggestions',
                  type: 'array',
                  localized: true,
                  label: 'Bog‘lash taklifi (avtomatik)',
                  labels: { singular: 'Taklif', plural: 'Takliflar' },
                  access: { read: loggedInField, create: hookOnlyField, update: hookOnlyField },
                  admin: {
                    readOnly: true,
                    description: 'Saqlashda matnda nomi yoki aliasi uchragan, lekin bog‘lanmagan tashkilotlar. Mos bo‘lsa, “Tashkilotlar” yoki yuqoridagi maydonlarga o‘zingiz qo‘shing.',
                  },
                  fields: [
                    { name: 'organization', type: 'relationship', relationTo: 'organizations', label: 'Tashkilot' },
                    { name: 'matched', type: 'text', label: 'Topilgan yozuv (normallashtirilgan)' },
                  ],
                },
                {
                  name: 'geoCoverage',
                  type: 'select',
                  label: 'Geografik qamrov',
                  options: [
                    { label: 'O‘zbekiston', value: 'uzbekistan' },
                    { label: 'Markaziy Osiyo', value: 'central-asia' },
                    { label: 'MDH', value: 'cis' },
                    { label: 'Global', value: 'global' },
                  ],
                },
              ],
            },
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
              access: { read: loggedInField, create: hookOnlyField, update: hookOnlyField },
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
                {
                  name: 'ref',
                  type: 'relationship',
                  relationTo: 'sources',
                  label: 'Manbalar ro‘yxatidagi yozuv',
                  admin: { description: 'Bo‘sh qolsa, saqlashda URL bo‘yicha topiladi yoki yaratiladi.' },
                },
                {
                  name: 'kind',
                  type: 'select',
                  label: 'Manba darajasi',
                  options: [
                    { label: 'Birlamchi', value: 'primary' },
                    { label: 'Ikkilamchi', value: 'secondary' },
                  ],
                  admin: { description: 'Bo‘sh qolsa, bog‘langan manbadan olinadi. Birlamchi: rasmiy yoki asl hujjat.' },
                },
              ],
            },
            {
              name: 'facts',
              type: 'array',
              label: 'Muhim faktlar va raqamlar',
              fields: [
                // Faqat fakt matni tarjima qilinadi; raqam, sana, manba barcha tillarda bir xil (addendum 4.3).
                { name: 'claim', type: 'text', label: 'Fakt / raqam', localized: true, admin: { description: 'Fakt matni (har tilda). Qolgan maydonlar barcha tillar uchun umumiy.' } },
                {
                  name: 'claimType',
                  type: 'select',
                  label: 'Turi',
                  defaultValue: 'fact',
                  options: [
                    { label: 'Fakt', value: 'fact' },
                    { label: 'Hisob-kitob (tahririyat hisobi)', value: 'calculation' },
                    { label: 'Baho (ekspert / taxmin)', value: 'estimate' },
                    { label: 'Prognoz', value: 'forecast' },
                  ],
                  admin: { description: 'Fakt — manbada aytilgan; hisob-kitob — manbadagi raqamlardan Puls hisoblagan; baho — ekspert fikri yoki taxmin; prognoz — kelajak haqida.' },
                },
                { name: 'value', type: 'number', label: 'Qiymat', admin: { description: 'Raqamning o‘zi (masalan, 13.5). Birlik va valyuta alohida.' } },
                { name: 'unit', type: 'text', label: 'Birlik', admin: { description: 'Masalan: %, mlrd, ta.' } },
                { name: 'currency', type: 'text', label: 'Valyuta', admin: { description: 'ISO kod: UZS, USD, EUR (pul bo‘lmasa bo‘sh).' } },
                { name: 'period', type: 'text', label: 'Davr', admin: { description: 'Masalan: 2026 yil 9 oyi, 2026-Q3.' } },
                { name: 'baseline', type: 'text', label: 'Taqqoslash bazasi' },
                { name: 'sourceUrl', type: 'text', label: 'Manba URL' },
                {
                  name: 'sourceRef',
                  type: 'relationship',
                  relationTo: 'sources',
                  label: 'Manba (ro‘yxatdan)',
                  admin: { description: 'Bo‘sh qolsa, saqlashda “Manba URL” bo‘yicha topiladi yoki yaratiladi.' },
                },
                { name: 'locator', type: 'text', label: 'Dalil joyi', admin: { description: 'Hujjat ichida: sahifa, jadval, band (masalan: “3-bet, 2-jadval”).' } },
                { name: 'eventDate', type: 'date', label: 'Voqea sanasi', admin: { description: 'Voqea sodir bo‘lgan sana.', date: { pickerAppearance: 'dayOnly' } } },
                { name: 'announcedAt', type: 'date', label: 'E’lon sanasi', admin: { description: 'Rasmiy e’lon qilingan sana.', date: { pickerAppearance: 'dayOnly' } } },
                { name: 'effectiveAt', type: 'date', label: 'Kuchga kirish sanasi', admin: { description: 'Qaror, tarif yoki qoida amal qila boshlaydigan sana.', date: { pickerAppearance: 'dayOnly' } } },
                { name: 'checkedAt', type: 'date', label: 'Oxirgi tekshiruv', admin: { description: 'Fakt manbaga qarab oxirgi marta tekshirilgan sana.' } },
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
    {
      // Maqola statistikasi (30 kun) — faqat saqlangan hujjatda va faqat muharrir/admin uchun (komponent ichida tekshiriladi). `ui`: DB’ga ta’sir qilmaydi.
      name: 'statsPanel',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: '/components/admin/stats/StatsSidebarField#StatsSidebarField' } },
    },
    { name: 'section', type: 'relationship', relationTo: 'sections', label: 'Bo‘lim', admin: { position: 'sidebar' } },
    { name: 'format', type: 'select', label: 'Janr', options: contentFormats.map((f) => ({ label: f.label, value: f.value })), admin: { position: 'sidebar' } },
    { name: 'rubric', type: 'select', label: 'Rubrika', options: [{ label: 'Raqamda', value: 'raqamda' }], admin: { position: 'sidebar' } },
    { name: 'topics', type: 'relationship', relationTo: 'topics', hasMany: true, label: 'Mavzular', admin: { position: 'sidebar' } },
    { name: 'organizations', type: 'relationship', relationTo: 'organizations', hasMany: true, label: 'Tashkilotlar', admin: { position: 'sidebar' } },
    { name: 'regulations', type: 'relationship', relationTo: 'regulations', hasMany: true, label: 'Hujjatlar / regulyatsiya', admin: { position: 'sidebar', description: 'Material tayangan qonun, qaror yoki hujjat.' } },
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
    { name: 'eventDate', type: 'date', label: 'Voqea sanasi', admin: { position: 'sidebar', description: 'Ma’lum bo‘lsa: voqea sodir bo‘lgan sana (nashr vaqti emas).', date: { pickerAppearance: 'dayOnly' } } },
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
    { name: 'createdBy', type: 'relationship', relationTo: 'users', access: { read: loggedInField }, admin: { position: 'sidebar', readOnly: true } },
  ],
}
