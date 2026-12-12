import { APIError, type CollectionConfig } from 'payload'

import { isEditorOrAdmin } from '../access'
import {
  BENCH_LOCALES,
  CATEGORY_LABELS,
  PROMPT_CATEGORIES,
  PROMPT_STATUS_LABELS,
  PROMPT_STATUSES,
  TARGET_PER_LOCALE,
  TEST_GROUP_LABELS,
  TEST_GROUPS,
} from '../lib/geo/benchmark'
import { promptsImportHandler } from '../lib/geo/endpoints'

/**
 * GEO benchmark: promptlar registri (addendum 8; PLAN.md 12.3 PR 12, GEO-05).
 * Maqsad — har tilda (uz/en/ru) 100 ta tasdiqlangan prompt; 300 ta tasdiqlanmaguncha registr “to‘liq emas”.
 * Faqat muharrir va admin; public kirish yo‘q.
 */
export const BenchmarkPrompts: CollectionConfig = {
  slug: 'benchmark-prompts',
  labels: { singular: 'Benchmark prompti', plural: 'Benchmark promptlari' },
  admin: {
    group: 'GEO benchmark',
    useAsTitle: 'promptId',
    defaultColumns: ['promptId', 'locale', 'category', 'status', 'testGroup', 'updatedAt'],
    description: `Maqsad: har tilda ${TARGET_PER_LOCALE} ta tasdiqlangan prompt (jami ${TARGET_PER_LOCALE * 3}). Qolganlari — qoralama navbati. CSV import: POST /api/benchmark-prompts/import/.`,
    components: { beforeList: ['/components/admin/geo/BenchmarkImport#PromptImport'] },
  },
  access: { read: isEditorOrAdmin, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  defaultSort: 'promptId',
  endpoints: [{ path: '/import', method: 'post', handler: promptsImportHandler }],
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data && typeof data.promptId === 'string') data.promptId = data.promptId.trim().toUpperCase()
        return data
      },
    ],
    // Javoblari bor prompt o‘chirilmaydi (tarix saqlanadi) — “Ishlatilmaydi” holatiga o‘tkazing.
    beforeDelete: [
      async ({ id, req }) => {
        const n = await req.payload.count({ collection: 'benchmark-responses', where: { prompt: { equals: id } }, req, overrideAccess: true })
        if (n.totalDocs) throw new APIError('Bu promptga javoblar bor, shuning uchun o‘chirilmaydi. Holatini “Ishlatilmaydi” qiling.', 400)
      },
    ],
  },
  fields: [
    { name: 'promptId', type: 'text', required: true, unique: true, index: true, label: 'Prompt ID', admin: { description: 'Masalan: UZ-BANK-001 (barqaror, o‘zgartirilmaydi).' } },
    { name: 'locale', type: 'select', required: true, index: true, label: 'Til', options: BENCH_LOCALES.map((l) => ({ label: l.toUpperCase(), value: l })) },
    { name: 'text', type: 'textarea', required: true, label: 'Prompt matni', maxLength: 2000 },
    { name: 'category', type: 'select', required: true, label: 'Kategoriya', options: PROMPT_CATEGORIES.map((c) => ({ label: CATEGORY_LABELS[c], value: c })) },
    { name: 'intent', type: 'text', label: 'Intent (foydalanuvchi niyati)' },
    { name: 'entities', type: 'relationship', relationTo: 'organizations', hasMany: true, label: 'Tashkilotlar' },
    { name: 'topics', type: 'relationship', relationTo: 'topics', hasMany: true, label: 'Mavzular' },
    {
      name: 'targetUrls',
      type: 'array',
      label: 'Kutilgan Puls sahifalari',
      admin: { description: 'Javobda havola berilishi kutilgan Puls URL’lari.' },
      fields: [{ name: 'url', type: 'text', required: true, label: 'URL' }],
    },
    { name: 'testGroup', type: 'select', required: true, defaultValue: 'control', label: 'Test guruhi', options: TEST_GROUPS.map((g) => ({ label: TEST_GROUP_LABELS[g], value: g })) },
    { name: 'status', type: 'select', required: true, defaultValue: 'draft', index: true, label: 'Holat', options: PROMPT_STATUSES.map((s) => ({ label: PROMPT_STATUS_LABELS[s], value: s })) },
    { name: 'notes', type: 'textarea', label: 'Izoh' },
  ],
}
