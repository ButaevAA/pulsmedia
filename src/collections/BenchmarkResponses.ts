import type { CollectionConfig, PayloadRequest } from 'payload'

import { isEditorOrAdmin } from '../access'
import {
  EXCERPT_MAX,
  mentionsBrand,
  normalizeCitations,
  pulsHosts,
  RESPONSE_STATUS_LABELS,
  RESPONSE_STATUSES,
  REVIEW_LABELS,
  REVIEW_STATES,
  type CitationInput,
} from '../lib/geo/benchmark'
import { responsesExportHandler } from '../lib/geo/endpoints'

const idOf = (v: unknown): number | null => (v && typeof v === 'object' ? ((v as { id?: number }).id ?? null) : ((v as number | null | undefined) ?? null))

/** Run hisoblagichlari (javoblar, yaroqlilar) — javob o‘zgarganda qayta sanaladi. */
async function recountRun(req: PayloadRequest, runId: number | null) {
  if (!runId) return
  const where = (extra = {}) => ({ run: { equals: runId }, ...extra })
  const [all, ok] = await Promise.all([
    req.payload.count({ collection: 'benchmark-responses', where: where(), req, overrideAccess: true }),
    req.payload.count({ collection: 'benchmark-responses', where: where({ status: { equals: 'valid' } }), req, overrideAccess: true }),
  ])
  await req.payload.update({
    collection: 'benchmark-runs',
    id: runId,
    data: { responsesCount: all.totalDocs, validCount: ok.totalDocs },
    req,
    overrideAccess: true,
    depth: 0,
    disableErrors: true,
  } as never)
}

/**
 * GEO benchmark: bitta run’dagi bitta promptga javob. Havolalar (citations) — isPuls host bo‘yicha avtomatik;
 * tekshiruv (to‘g‘ri/noto‘g‘ri) belgilanganda kim va qachon avtomatik yoziladi. brandMentioned matndan avtomatik
 * belgilanadi (/\bpuls\b|pulsnotes/i), qo‘lda o‘zgartirish mumkin. (run, prompt) juftligi noyob.
 */
export const BenchmarkResponses: CollectionConfig = {
  slug: 'benchmark-responses',
  labels: { singular: 'Benchmark javobi', plural: 'Benchmark javoblari' },
  admin: {
    group: 'GEO benchmark',
    useAsTitle: 'promptKey',
    defaultColumns: ['promptKey', 'run', 'status', 'brandMentioned', 'answeredAt'],
    description: 'Javob matnining qisqa parchasi (ixtiyoriy) va havolalar. Puls havolalarini tekshirish — “GEO Analytics” sahifasidagi navbatdan.',
  },
  access: { read: isEditorOrAdmin, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  defaultSort: '-answeredAt',
  endpoints: [{ path: '/export', method: 'get', handler: responsesExportHandler }],
  indexes: [{ fields: ['run', 'prompt'], unique: true }],
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, operation, req }) => {
        if (data.citations !== undefined) {
          data.citations = normalizeCitations((data.citations ?? []) as CitationInput[], (originalDoc?.citations ?? []) as CitationInput[], {
            userId: (req.user?.id as number | undefined) ?? null,
            now: new Date(),
            hosts: pulsHosts(),
          })
        }
        // Brend eslatmasi: yangi yozuvda yoki matn o‘zgarganda, matnda Puls bo‘lsa — belgilanadi (qo‘lda o‘chirish mumkin).
        const excerpt = data.responseExcerpt ?? originalDoc?.responseExcerpt
        const excerptChanged = operation === 'create' || (data.responseExcerpt !== undefined && data.responseExcerpt !== originalDoc?.responseExcerpt)
        if (excerptChanged && mentionsBrand(excerpt) && !req.context?.keepBrandMentioned) data.brandMentioned = true
        const promptId = idOf(data.prompt ?? originalDoc?.prompt)
        if (promptId) {
          const p = await req.payload.findByID({ collection: 'benchmark-prompts', id: promptId, depth: 0, req, overrideAccess: true, disableErrors: true })
          data.promptKey = p?.promptId ?? String(promptId)
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        if (req.context?.skipRunCounters) return doc
        const now = idOf(doc.run)
        const before = idOf(previousDoc?.run)
        await recountRun(req, now)
        if (before && before !== now) await recountRun(req, before)
        return doc
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        if (!req.context?.skipRunCounters) await recountRun(req, idOf(doc.run))
        return doc
      },
    ],
  },
  fields: [
    { name: 'promptKey', type: 'text', label: 'Prompt ID', admin: { readOnly: true, description: 'Promptdan avtomatik.' } },
    { name: 'run', type: 'relationship', relationTo: 'benchmark-runs', required: true, index: true, label: 'O‘tkazish (run)' },
    { name: 'prompt', type: 'relationship', relationTo: 'benchmark-prompts', required: true, index: true, label: 'Prompt' },
    { name: 'status', type: 'select', required: true, defaultValue: 'valid', label: 'Javob holati', options: RESPONSE_STATUSES.map((s) => ({ label: RESPONSE_STATUS_LABELS[s], value: s })) },
    { name: 'answeredAt', type: 'date', label: 'Javob vaqti', admin: { date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'responseExcerpt', type: 'textarea', maxLength: EXCERPT_MAX, label: 'Javob parchasi (ixtiyoriy)', admin: { description: `Ko‘pi bilan ${EXCERPT_MAX} belgi.` } },
    {
      name: 'brandMentioned',
      type: 'checkbox',
      defaultValue: false,
      label: 'Puls eslatilgan',
      admin: { description: 'Parchada “Puls” yoki “pulsnotes” bo‘lsa avtomatik belgilanadi; qo‘lda o‘zgartirish mumkin.' },
    },
    {
      name: 'citations',
      type: 'array',
      label: 'Havolalar (citations)',
      fields: [
        { name: 'url', type: 'text', required: true, label: 'URL' },
        { name: 'position', type: 'number', label: 'O‘rni' },
        { name: 'isPuls', type: 'checkbox', defaultValue: false, label: 'Puls havolasi', admin: { readOnly: true, description: 'Host bo‘yicha avtomatik.' } },
        { name: 'review', type: 'select', required: true, defaultValue: 'unchecked', label: 'Tekshiruv', options: REVIEW_STATES.map((s) => ({ label: REVIEW_LABELS[s], value: s })), admin: { description: 'To‘g‘ri — URL to‘g‘ri va dalil mos keladi.' } },
        { name: 'reviewNote', type: 'text', label: 'Tekshiruv izohi' },
        { name: 'reviewedBy', type: 'relationship', relationTo: 'users', label: 'Kim tekshirdi', admin: { readOnly: true } },
        { name: 'reviewedAt', type: 'date', label: 'Qachon', admin: { readOnly: true } },
      ],
    },
  ],
}
