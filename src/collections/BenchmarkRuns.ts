import type { CollectionConfig } from 'payload'

import { hookOnlyField, isEditorOrAdmin } from '../access'
import { BENCH_LOCALES, PLATFORM_LABELS, PLATFORMS, RUN_SOURCE_LABELS, RUN_SOURCES } from '../lib/geo/benchmark'
import { runImportHandler } from '../lib/geo/endpoints'

/**
 * GEO benchmark: bitta platforma/model/rejimdagi o‘tkazish (run). Platforma API’lari bu bosqichda ulanmagan:
 * natijalar qo‘lda (iste’molchi UI) yoki CSV import orqali kiritiladi. Iste’molchi UI natijasi API natijasiga teng emas —
 * `source` maydoni saqlanadi va ekranda ko‘rsatiladi. API kalitlari faqat server env’da bo‘ladi, CMS maydonlarida hech qachon.
 */
export const BenchmarkRuns: CollectionConfig = {
  slug: 'benchmark-runs',
  labels: { singular: 'Benchmark o‘tkazish', plural: 'Benchmark o‘tkazishlari' },
  admin: {
    group: 'GEO benchmark',
    useAsTitle: 'label',
    defaultColumns: ['label', 'platform', 'model', 'locale', 'source', 'responsesCount', 'validCount', 'startedAt'],
    description: 'Platforma API’lari ulanmagan (ChatGPT, Gemini, Claude, Perplexity, Copilot). Javoblar CSV importi — tahrir sahifasining yon panelida.',
  },
  access: { read: isEditorOrAdmin, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  defaultSort: '-startedAt',
  endpoints: [{ path: '/:id/import', method: 'post', handler: runImportHandler }],
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        // Javoblar run’ga bog‘langan: avval ularni o‘chiramiz (FK xatosi o‘rniga).
        await req.payload.delete({ collection: 'benchmark-responses', where: { run: { equals: id } }, req, overrideAccess: true, context: { skipRunCounters: true } })
      },
    ],
  },
  fields: [
    { name: 'label', type: 'text', required: true, label: 'Nomi', admin: { description: 'Masalan: 2026-12 ChatGPT web search, UZ.' } },
    { name: 'platform', type: 'select', required: true, index: true, label: 'Platforma', options: PLATFORMS.map((p) => ({ label: PLATFORM_LABELS[p], value: p })) },
    { name: 'model', type: 'text', label: 'Model', admin: { description: 'Masalan: gpt-5, gemini-2.5-pro (UI’da ko‘ringanidek).' } },
    { name: 'searchMode', type: 'text', label: 'Qidiruv rejimi', admin: { description: 'Masalan: web search on / off.' } },
    { name: 'locale', type: 'select', label: 'Interfeys tili', options: BENCH_LOCALES.map((l) => ({ label: l.toUpperCase(), value: l })) },
    {
      name: 'source',
      type: 'select',
      required: true,
      defaultValue: 'manual-ui',
      label: 'Manba',
      options: RUN_SOURCES.map((s) => ({ label: RUN_SOURCE_LABELS[s], value: s })),
      admin: { description: 'Iste’molchi UI natijasi API natijasi bilan bir xil emas.' },
    },
    { name: 'startedAt', type: 'date', required: true, label: 'Boshlangan', admin: { date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'finishedAt', type: 'date', label: 'Tugagan', admin: { date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'notes', type: 'textarea', label: 'Izoh' },
    {
      name: 'quota',
      type: 'group',
      label: 'Kvota (API runner uchun, hozircha ishlatilmaydi)',
      admin: { description: 'Avtomatik runner hali qurilmagan. API kalitlari faqat server muhitida (env) saqlanadi — bu yerda emas.' },
      fields: [
        { name: 'maxPrompts', type: 'number', min: 0, label: 'Ko‘pi bilan promptlar' },
        { name: 'maxRequestsPerMinute', type: 'number', min: 0, label: 'Daqiqasiga so‘rovlar' },
        { name: 'budgetUsd', type: 'number', min: 0, label: 'Byudjet (USD)' },
      ],
    },
    {
      name: 'responsesCount',
      type: 'number',
      defaultValue: 0,
      label: 'Javoblar',
      access: { create: hookOnlyField, update: hookOnlyField },
      admin: { readOnly: true, position: 'sidebar', description: 'Avtomatik hisoblanadi.' },
    },
    {
      name: 'validCount',
      type: 'number',
      defaultValue: 0,
      label: 'Yaroqli javoblar',
      access: { create: hookOnlyField, update: hookOnlyField },
      admin: { readOnly: true, position: 'sidebar', description: 'Avtomatik hisoblanadi.' },
    },
    { name: 'importUi', type: 'ui', admin: { position: 'sidebar', components: { Field: '/components/admin/geo/BenchmarkImport#RunResponsesImport' } } },
  ],
}
