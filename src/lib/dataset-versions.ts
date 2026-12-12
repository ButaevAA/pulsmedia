import type { Payload, PayloadHandler, PayloadRequest } from 'payload'
import { commitTransaction, initTransaction, killTransaction } from 'payload'

import { parseImport, validateImport, type DiffSummary, type ObservationLike } from './dataset-import'
import { findOrCreateSource } from './source-refs'

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))
const role = (u: unknown) => (u as { role?: string } | null | undefined)?.role ?? ''

export type NewObservation = { organization: number; period: string; value: number | null; sourceRef?: number | null; locator?: string | null; note?: string | null }

/** Yangi versiya + kuzatuvlar (endpoint, seed). status=approved bo‘lsa — versiya hook’i to‘plamning joriy versiyasini o‘rnatadi. */
export async function createDatasetVersion(
  payload: Payload,
  input: {
    dataset: { id: number; unit?: string | null; currency?: string | null }
    observations: NewObservation[]
    status?: 'draft' | 'approved'
    changeNote?: string
    importedFile?: string | null
    diff?: DiffSummary | null
    /** Seed/ko‘chirish: tasdiqlashda to‘plamning “Ma’lumot yangilangan sana”si o‘zgarmaydi. */
    keepDataUpdatedAt?: boolean
  },
  req?: Partial<PayloadRequest>,
): Promise<{ id: number; version: number }> {
  const { dataset } = input
  const version = await payload.create({
    collection: 'dataset-versions',
    locale: 'uz',
    data: { dataset: dataset.id, status: 'draft', changeNote: input.changeNote ?? '', importedFile: input.importedFile ?? null } as never,
    depth: 0,
    req,
    overrideAccess: true,
    context: { datasetVersion: { rowCount: input.observations.length, diff: input.diff ?? null } },
  })
  for (const o of input.observations) {
    await payload.create({
      collection: 'observations',
      data: {
        dataset: dataset.id,
        version: version.id,
        organization: o.organization,
        period: o.period,
        value: o.value,
        unit: dataset.unit ?? null,
        currency: dataset.currency || null,
        sourceRef: o.sourceRef ?? null,
        locator: o.locator ?? null,
        note: o.note ?? null,
      },
      depth: 0,
      req,
      overrideAccess: true,
    })
  }
  if (input.status === 'approved') {
    await payload.update({
      collection: 'dataset-versions',
      id: version.id,
      data: { status: 'approved' },
      depth: 0,
      req,
      overrideAccess: true,
      context: input.keepDataUpdatedAt ? { keepDataUpdatedAt: true } : {},
    })
  }
  return { id: version.id, version: version.version ?? 1 }
}

/** Joriy versiya kuzatuvlari taqqoslash shaklida (tashkilot slug’i, manba URL’i). */
export async function currentObservations(payload: Payload, versionId: number | null | undefined, req?: Partial<PayloadRequest>): Promise<ObservationLike[]> {
  if (!versionId) return []
  const res = await payload.find({ collection: 'observations', where: { version: { equals: versionId } }, depth: 1, limit: 10000, pagination: false, req, overrideAccess: true })
  return res.docs.map((o) => ({
    organization: typeof o.organization === 'object' ? (o.organization?.slug ?? '') : '',
    period: o.period,
    value: o.value ?? null,
    sourceUrl: o.sourceRef && typeof o.sourceRef === 'object' ? o.sourceRef.url : null,
    locator: o.locator ?? null,
  }))
}

async function readCsvBody(req: PayloadRequest): Promise<{ csv: string; filename: string | null; changeNote: string }> {
  const type = req.headers.get('content-type') ?? ''
  const raw = req.text ? await req.text() : ''
  const headerName = req.headers.get('x-filename')
  if (type.includes('application/json')) {
    const body = JSON.parse(raw || '{}') as { csv?: unknown; filename?: unknown; changeNote?: unknown }
    return {
      csv: typeof body.csv === 'string' ? body.csv : '',
      filename: typeof body.filename === 'string' ? body.filename : headerName,
      changeNote: typeof body.changeNote === 'string' ? body.changeNote : '',
    }
  }
  return { csv: raw, filename: headerName, changeNote: '' }
}

/**
 * POST /api/datasets/:id/import — CSV (text/csv yoki JSON {csv, filename?, changeNote?}).
 * Ustunlar: organization (slug), period, value, source_url?, locator?. Xato bo‘lsa 400 + hisobot, hech narsa yozilmaydi;
 * aks holda yangi qoralama versiya: {versionId, version, diff, report}.
 */
export const datasetImportHandler: PayloadHandler = async (req) => {
  if (!['admin', 'editor', 'author'].includes(role(req.user))) return Response.json({ error: 'Forbidden' }, { status: 403 })
  const id = Number(req.routeParams?.id)
  const payload = req.payload
  const dataset = Number.isFinite(id) ? await payload.findByID({ collection: 'datasets', id, depth: 0, locale: 'uz', overrideAccess: true, disableErrors: true }) : null
  if (!dataset) return Response.json({ error: 'Not found' }, { status: 404 })
  let body: Awaited<ReturnType<typeof readCsvBody>>
  try {
    body = await readCsvBody(req)
  } catch {
    return Response.json({ error: 'Bad request: JSON {csv} yoki text/csv kutilgan' }, { status: 400 })
  }
  const periods = (dataset.periods ?? []).map((p) => p.label)
  const current = await currentObservations(payload, idOf(dataset.currentVersion))
  // Fayldagi slug’lar bo‘yicha mavjud tashkilotlar (qolganlari tekshiruvda “noma’lum”).
  const slugs = [...new Set(parseImport(body.csv).rows.map((r) => r.organization).filter(Boolean))]
  const orgDocs = slugs.length
    ? (await payload.find({ collection: 'organizations', where: { slug: { in: slugs } }, depth: 0, limit: slugs.length, pagination: false, overrideAccess: true })).docs
    : []
  const orgBySlug = new Map(orgDocs.map((o) => [o.slug, o.id]))
  const { report, rows } = validateImport(body.csv, { organizations: orgBySlug.keys(), periods, current })
  if (!report.ok) return Response.json({ ok: false, report }, { status: 400 })

  const shouldCommit = await initTransaction(req)
  try {
    const sources = new Map<string, number | null>()
    const observations: NewObservation[] = []
    for (const r of rows) {
      let sourceRef: number | null = null
      if (r.sourceUrl) {
        if (!sources.has(r.sourceUrl)) sources.set(r.sourceUrl, ((await findOrCreateSource(payload, { url: r.sourceUrl }, req))?.id as number | undefined) ?? null)
        sourceRef = sources.get(r.sourceUrl) ?? null
      }
      observations.push({ organization: orgBySlug.get(r.organization)!, period: r.period, value: r.value, sourceRef, locator: r.locator })
    }
    const created = await createDatasetVersion(
      payload,
      { dataset, observations, status: 'draft', changeNote: body.changeNote, importedFile: body.filename || 'import.csv', diff: report.diff },
      req,
    )
    if (shouldCommit) await commitTransaction(req)
    return Response.json({ ok: true, versionId: created.id, version: created.version, diff: report.diff, report }, { status: 201 })
  } catch (err) {
    if (shouldCommit) await killTransaction(req)
    payload.logger.error({ err, msg: 'Dataset import failed' })
    return Response.json({ ok: false, error: 'Import failed' }, { status: 500 })
  }
}
