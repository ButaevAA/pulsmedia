import type { Access, CollectionAfterChangeHook, CollectionBeforeChangeHook, CollectionConfig, FieldAccess } from 'payload'
import { Forbidden } from 'payload'

import { editorFieldOnly, hookOnlyField, isEditorOrAdmin, isLoggedIn } from '../access'
import { writeAudit } from '../lib/audit'

const role = (u: unknown) => (u as { role?: string } | null | undefined)?.role ?? ''
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

/** Muallif ham versiya yaratadi (faqat qoralama); tahrir va tasdiq — muharrir va admin. */
const authorOrAbove: Access = ({ req }) => ['admin', 'editor', 'author'].includes(role(req.user))
/** Holat: muallif faqat “Qoralama” qiymatini yubora oladi. */
const statusAccess: FieldAccess = (args) => editorFieldOnly(args) || (args.data as { status?: string } | undefined)?.status !== 'approved'

/** Bugungi sana (tahririyat vaqti, UTC+5); testlar va CI uchun PULS_TODAY. */
export const todayIso = () => {
  if (process.env.PULS_TODAY) return `${process.env.PULS_TODAY}T00:00:00.000Z`
  const d = new Date(Date.now() + 5 * 3600_000)
  return `${d.toISOString().slice(0, 10)}T00:00:00.000Z`
}

type Ctx = { datasetVersion?: { rowCount?: number; diff?: unknown }; skipVersionApprove?: boolean; keepDataUpdatedAt?: boolean }

const beforeChange: CollectionBeforeChangeHook = async ({ data, req, operation, originalDoc }) => {
  const ctx = req.context as Ctx
  const user = req.user
  // Tasdiqlash huquqi: maydon ruxsatidan tashqari server tekshiruvi (ichki Local API chaqiruvlari — foydalanuvchisiz — ruxsat).
  if (data.status === 'approved' && originalDoc?.status !== 'approved' && user && !['admin', 'editor'].includes(role(user))) {
    throw new Forbidden(req.t)
  }
  if (operation === 'create') {
    const datasetId = idOf(data.dataset)
    const last = await req.payload.find({
      collection: 'dataset-versions',
      where: { dataset: { equals: datasetId } },
      sort: '-version',
      limit: 1,
      depth: 0,
      req,
      overrideAccess: true,
    })
    data.version = (last.docs[0]?.version ?? 0) + 1
    if (user && role(user) === 'author') data.status = 'draft'
    if (ctx.datasetVersion) {
      data.rowCount = ctx.datasetVersion.rowCount ?? 0
      data.diff = ctx.datasetVersion.diff ?? null
    }
  } else if (originalDoc) {
    data.dataset = originalDoc.dataset
    data.version = originalDoc.version
    const count = await req.payload.count({ collection: 'observations', where: { version: { equals: originalDoc.id } }, req, overrideAccess: true })
    data.rowCount = count.totalDocs
  }
  if (data.status === 'approved' && originalDoc?.status !== 'approved') {
    data.approvedAt = new Date().toISOString()
    if (user) data.approvedBy = user.id
  }
  return data
}

/** Tasdiqlanganda: to‘plamning joriy versiyasi shu, oldingi tasdiqlangan — “Eskirgan”, sana bugun, audit yozuvi. */
const afterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, req }) => {
  const ctx = req.context as Ctx
  if (ctx.skipVersionApprove || doc.status !== 'approved' || previousDoc?.status === 'approved') return doc
  const datasetId = idOf(doc.dataset)
  const prev = await req.payload.find({
    collection: 'dataset-versions',
    where: { and: [{ dataset: { equals: datasetId } }, { status: { equals: 'approved' } }, { id: { not_equals: doc.id } }] },
    depth: 0,
    limit: 100,
    req,
    overrideAccess: true,
  })
  for (const p of prev.docs) {
    await req.payload.update({
      collection: 'dataset-versions',
      id: p.id,
      data: { status: 'superseded' },
      depth: 0,
      req,
      overrideAccess: true,
      context: { skipVersionApprove: true },
    })
  }
  await req.payload.update({
    collection: 'datasets',
    id: datasetId,
    data: ctx.keepDataUpdatedAt ? { currentVersion: doc.id } : { currentVersion: doc.id, dataUpdatedAt: todayIso() },
    depth: 0,
    req,
    overrideAccess: true,
  })
  if (req.user) {
    await writeAudit(
      { req },
      {
        action: 'approve',
        summary: `Puls Data: to‘plam #${datasetId}, versiya ${doc.version} tasdiqlandi`,
        user: req.user.id,
        details: { collection: 'dataset-versions', dataset: datasetId, versionId: doc.id, version: doc.version, superseded: prev.docs.map((p) => p.id), diff: doc.diff ?? null },
      },
    )
  }
  return doc
}

/**
 * Puls Data versiyalari (PLAN.md 12.3 PR 10, addendum 6): har import — yangi qoralama versiya;
 * muharrir tasdiqlaganda to‘plamning joriy versiyasi bo‘ladi, oldingisi “Eskirgan”. Versiyalar tarix: o‘chirilmaydi.
 */
export const DatasetVersions: CollectionConfig = {
  slug: 'dataset-versions',
  labels: { singular: 'Dataset versiyasi', plural: 'Dataset versiyalari' },
  admin: {
    group: 'Puls Data',
    useAsTitle: 'version',
    defaultColumns: ['dataset', 'version', 'status', 'rowCount', 'approvedAt', 'createdAt'],
    description: 'CSV import har safar yangi qoralama versiya yaratadi. Holatni “Tasdiqlangan”ga o‘tkazish (faqat muharrir/admin) uni saytdagi joriy versiyaga aylantiradi.',
  },
  access: { read: isLoggedIn, create: authorOrAbove, update: isEditorOrAdmin, delete: () => false },
  hooks: { beforeChange: [beforeChange], afterChange: [afterChange] },
  fields: [
    { name: 'dataset', type: 'relationship', relationTo: 'datasets', required: true, index: true, label: 'To‘plam' },
    {
      name: 'version',
      type: 'number',
      index: true,
      label: 'Versiya',
      access: { create: hookOnlyField, update: hookOnlyField },
      admin: { readOnly: true, position: 'sidebar', description: 'Avtomatik: har to‘plam uchun 1, 2, 3…' },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      label: 'Holati',
      access: { create: statusAccess, update: editorFieldOnly },
      options: [
        { label: 'Qoralama', value: 'draft' },
        { label: 'Tasdiqlangan', value: 'approved' },
        { label: 'Eskirgan', value: 'superseded' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'changeNote', type: 'textarea', localized: true, label: 'O‘zgarish izohi' },
    { name: 'importedFile', type: 'text', label: 'Import qilingan fayl', admin: { readOnly: true } },
    {
      name: 'rowCount',
      type: 'number',
      label: 'Qatorlar soni',
      access: { create: hookOnlyField, update: hookOnlyField },
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'diff',
      type: 'json',
      label: 'Farq (joriy versiyaga nisbatan)',
      access: { create: hookOnlyField, update: hookOnlyField },
      admin: { readOnly: true, description: 'added / changed / removed / unchanged — import paytidagi joriy versiyaga nisbatan.' },
    },
    {
      name: 'approvedBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Tasdiqlagan',
      access: { create: hookOnlyField, update: hookOnlyField },
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'approvedAt',
      type: 'date',
      label: 'Tasdiqlangan vaqt',
      access: { create: hookOnlyField, update: hookOnlyField },
      admin: { readOnly: true, position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
  ],
}
