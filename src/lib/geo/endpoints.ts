import type { PayloadHandler, PayloadRequest } from 'payload'
import { commitTransaction, initTransaction, killTransaction } from 'payload'

import { METRICS } from '../analytics/metrics'
import { canSeeQa } from '../qa/report'
import { validatePromptCsv, validateResponseCsv, type ImportIssue } from './benchmark'
import { CSV_MAX_BYTES, parseCsv, recordObject, splitList, toCsv } from './csv'
import { filterRows, joinRows, parseFilters } from './kpi'
import { loadAnalytics, loadBench } from './load'

/**
 * GEO benchmark import/eksport endpoint’lari (faqat muharrir va admin):
 *  - POST /api/benchmark-prompts/import/        — prompt CSV (promptId bo‘yicha upsert)
 *  - POST /api/benchmark-runs/:id/import/       — shu run uchun javoblar CSV
 *  - GET  /api/benchmark-responses/export/?…    — javoblar CSV (GEO Analytics filtrlari)
 *  - GET  /api/analytics-daily/export/?from&to&metric — kunlik hisoblagichlar CSV
 * Import: hammasi yoki hech narsa (tranzaksiya), qator raqamli xatolar, ≤ 5 MB. Body: text/csv yoki JSON {csv, filename?}.
 */

const forbidden = () => Response.json({ error: 'Forbidden' }, { status: 403 })

async function readCsvBody(req: PayloadRequest): Promise<{ csv: string; filename: string | null } | Response> {
  const len = Number(req.headers.get('content-length') ?? 0)
  if (len > CSV_MAX_BYTES + 1024) return Response.json({ ok: false, error: 'Fayl 5 MB dan katta' }, { status: 413 })
  const raw = req.text ? await req.text() : ''
  if (Buffer.byteLength(raw, 'utf8') > CSV_MAX_BYTES + 1024) return Response.json({ ok: false, error: 'Fayl 5 MB dan katta' }, { status: 413 })
  const type = req.headers.get('content-type') ?? ''
  const headerName = req.headers.get('x-filename')
  if (type.includes('application/json')) {
    try {
      const body = JSON.parse(raw || '{}') as { csv?: unknown; filename?: unknown }
      const csv = typeof body.csv === 'string' ? body.csv : ''
      if (Buffer.byteLength(csv, 'utf8') > CSV_MAX_BYTES) return Response.json({ ok: false, error: 'Fayl 5 MB dan katta' }, { status: 413 })
      return { csv, filename: typeof body.filename === 'string' ? body.filename : headerName }
    } catch {
      return Response.json({ ok: false, error: 'Bad request: JSON {csv} yoki text/csv kutilgan' }, { status: 400 })
    }
  }
  return { csv: raw, filename: headerName }
}

const report = (rowCount: number, errors: ImportIssue[]) => ({ rowCount, errors })

/** Fayldagi ustun qiymatlari (slug’larni oldindan bazadan topish uchun). */
function columnValues(csv: string, column: string, list = false): string[] {
  const t = parseCsv(csv)
  const out = new Set<string>()
  for (const r of t.records) {
    const v = recordObject(t.header, r.cells)[column.toLowerCase()]
    for (const x of list ? splitList(v) : v ? [v] : []) out.add(x)
  }
  return [...out]
}

export const promptsImportHandler: PayloadHandler = async (req) => {
  if (!canSeeQa(req.user)) return forbidden()
  const body = await readCsvBody(req)
  if (body instanceof Response) return body
  const payload = req.payload
  const orgSlugs = columnValues(body.csv, 'entities', true)
  const topicSlugs = columnValues(body.csv, 'topics', true)
  const orgs = orgSlugs.length
    ? (await payload.find({ collection: 'organizations', where: { slug: { in: orgSlugs } }, depth: 0, limit: orgSlugs.length, pagination: false, overrideAccess: true, select: { slug: true } })).docs
    : []
  const orgId = new Map(orgs.map((o) => [o.slug as string, o.id]))
  // Mavzu slug’i har tilda alohida: istalgan tildagi slug qabul qilinadi.
  const topicId = new Map<string, number>()
  if (topicSlugs.length) {
    const all = await payload.find({ collection: 'topics', locale: 'all', depth: 0, limit: 0, pagination: false, overrideAccess: true, select: { slug: true } } as never)
    for (const t of all.docs as { id: number; slug?: Record<string, string> | string }[]) {
      const s = t.slug
      for (const v of typeof s === 'string' ? [s] : Object.values(s ?? {})) if (v) topicId.set(v, t.id)
    }
  }
  const res = validatePromptCsv(body.csv, { organizations: orgId.keys(), topics: topicId.keys() })
  if (!res.ok) return Response.json({ ok: false, report: report(res.rowCount, res.errors) }, { status: 400 })

  const ids = res.rows.map((r) => r.promptId)
  const shouldCommit = await initTransaction(req)
  try {
    const existing = await payload.find({ collection: 'benchmark-prompts', where: { promptId: { in: ids } }, depth: 0, limit: ids.length, pagination: false, req, overrideAccess: true, select: { promptId: true } })
    const byPromptId = new Map(existing.docs.map((d) => [String(d.promptId), d.id]))
    let created = 0
    let updated = 0
    for (const r of res.rows) {
      const data = {
        promptId: r.promptId,
        locale: r.locale,
        category: r.category,
        text: r.text,
        intent: r.intent || null,
        entities: r.entities.map((s) => orgId.get(s)!),
        topics: r.topics.map((s) => topicId.get(s)!),
        targetUrls: r.targetUrls.map((url) => ({ url })),
        testGroup: r.testGroup,
        status: r.status,
      }
      const id = byPromptId.get(r.promptId)
      if (id) {
        await payload.update({ collection: 'benchmark-prompts', id, data: data as never, req, overrideAccess: true, depth: 0 })
        updated++
      } else {
        await payload.create({ collection: 'benchmark-prompts', data: data as never, req, overrideAccess: true, depth: 0 })
        created++
      }
    }
    if (shouldCommit) await commitTransaction(req)
    return Response.json({ ok: true, created, updated, report: report(res.rowCount, []) }, { status: 200 })
  } catch (err) {
    if (shouldCommit) await killTransaction(req)
    payload.logger.error({ err, msg: 'Benchmark prompt import failed' })
    return Response.json({ ok: false, error: 'Import failed' }, { status: 500 })
  }
}

type ExistingCitation = { url?: string; review?: string; reviewNote?: string | null }

export const runImportHandler: PayloadHandler = async (req) => {
  if (!canSeeQa(req.user)) return forbidden()
  const payload = req.payload
  const runId = Number(req.routeParams?.id)
  const run = Number.isFinite(runId) ? await payload.findByID({ collection: 'benchmark-runs', id: runId, depth: 0, overrideAccess: true, disableErrors: true }) : null
  if (!run) return Response.json({ error: 'Not found' }, { status: 404 })
  const body = await readCsvBody(req)
  if (body instanceof Response) return body
  const fileIds = columnValues(body.csv, 'promptId').map((s) => s.toUpperCase())
  const prompts = fileIds.length
    ? (await payload.find({ collection: 'benchmark-prompts', where: { promptId: { in: fileIds } }, depth: 0, limit: fileIds.length, pagination: false, overrideAccess: true, select: { promptId: true } })).docs
    : []
  const promptDoc = new Map(prompts.map((p) => [String(p.promptId), p.id]))
  const res = validateResponseCsv(body.csv, { promptIds: promptDoc.keys() })
  if (!res.ok) return Response.json({ ok: false, report: report(res.rowCount, res.errors) }, { status: 400 })

  const shouldCommit = await initTransaction(req)
  try {
    const existing = await payload.find({
      collection: 'benchmark-responses',
      where: { and: [{ run: { equals: runId } }, { prompt: { in: [...promptDoc.values()] } }] },
      depth: 0,
      limit: 0,
      pagination: false,
      req,
      overrideAccess: true,
    })
    const byPrompt = new Map(existing.docs.map((d) => [String(typeof d.prompt === 'object' ? d.prompt?.id : d.prompt), d]))
    let created = 0
    let updated = 0
    for (const r of res.rows) {
      const pid = promptDoc.get(r.promptId)!
      const old = byPrompt.get(String(pid))
      const oldCites = ((old?.citations ?? []) as ExistingCitation[]).filter((c) => c.url)
      // Qayta import: bir xil URL’ning tekshiruv bahosi saqlanadi.
      const citations = r.citations.map((url, i) => {
        const prev = oldCites.find((c) => c.url === url)
        return { url, position: i + 1, review: prev?.review ?? 'unchecked', reviewNote: prev?.reviewNote ?? null }
      })
      const data: Record<string, unknown> = { run: runId, prompt: pid, status: r.status, answeredAt: r.answeredAt, citations, responseExcerpt: r.responseExcerpt || null }
      if (r.brandMentioned != null) data.brandMentioned = r.brandMentioned
      // Fayldagi aniq true/false hook’ning avtomatik aniqlashidan ustun (har chaqiruvda qayta o‘rnatiladi).
      req.context = { ...(req.context ?? {}), keepBrandMentioned: r.brandMentioned != null, skipRunCounters: true }
      if (old) {
        await payload.update({ collection: 'benchmark-responses', id: old.id, data: data as never, req, overrideAccess: true, depth: 0 })
        updated++
      } else {
        await payload.create({ collection: 'benchmark-responses', data: data as never, req, overrideAccess: true, depth: 0 })
        created++
      }
    }
    req.context = { ...(req.context ?? {}), keepBrandMentioned: false, skipRunCounters: false }
    const [all, ok] = await Promise.all([
      payload.count({ collection: 'benchmark-responses', where: { run: { equals: runId } }, req, overrideAccess: true }),
      payload.count({ collection: 'benchmark-responses', where: { and: [{ run: { equals: runId } }, { status: { equals: 'valid' } }] }, req, overrideAccess: true }),
    ])
    await payload.update({ collection: 'benchmark-runs', id: runId, data: { responsesCount: all.totalDocs, validCount: ok.totalDocs } as never, req, overrideAccess: true, depth: 0 })
    if (shouldCommit) await commitTransaction(req)
    return Response.json({ ok: true, created, updated, report: report(res.rowCount, []) }, { status: 200 })
  } catch (err) {
    if (shouldCommit) await killTransaction(req)
    payload.logger.error({ err, msg: 'Benchmark responses import failed' })
    return Response.json({ ok: false, error: 'Import failed' }, { status: 500 })
  }
}

function csvResponse(name: string, body: string, truncated: string[]): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${name}"`,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  }
  if (truncated.length) headers['X-Truncated'] = encodeURIComponent(truncated.join(', '))
  return new Response(body, { status: 200, headers })
}

const searchParamsOf = (req: PayloadRequest): Record<string, string> => {
  const url = new URL(req.url ?? 'http://localhost/', 'http://localhost')
  return Object.fromEntries(url.searchParams.entries())
}

export const RESPONSE_EXPORT_HEADER = [
  'responseId', 'runId', 'runLabel', 'platform', 'model', 'searchMode', 'source', 'runLocale', 'runStartedAt',
  'promptId', 'promptLocale', 'category', 'testGroup', 'entities', 'topics', 'status', 'answeredAt', 'brandMentioned',
  'citations', 'pulsCitations', 'citationUrls', 'pulsCitationReviews', 'responseExcerpt',
]

export const responsesExportHandler: PayloadHandler = async (req) => {
  if (!canSeeQa(req.user)) return forbidden()
  const f = parseFilters(searchParamsOf(req))
  const truncated: string[] = []
  const bench = await loadBench(req.payload, req, truncated)
  const rows = filterRows(joinRows(bench.responses, bench.prompts, bench.runs), f)
  const body = toCsv(
    RESPONSE_EXPORT_HEADER,
    rows.map(({ response: r, prompt: p, run }) => {
      const puls = r.citations.filter((c) => c.isPuls)
      return [
        r.id, run?.id ?? '', run?.label ?? '', run?.platform ?? '', run?.model ?? '', run?.searchMode ?? '', run?.source ?? '', run?.locale ?? '', run?.startedAt ?? '',
        p?.promptId ?? '', p?.locale ?? '', p?.category ?? '', p?.testGroup ?? '', p?.entities.join(';') ?? '', p?.topics.join(';') ?? '', r.status, r.answeredAt ?? '', !!r.brandMentioned,
        r.citations.length, puls.length, r.citations.map((c) => c.url).join(';'), puls.map((c) => `${c.url} ${c.review ?? 'unchecked'}`).join(';'),
        bench.excerpts.get(String(r.id)) ?? '',
      ]
    }),
  )
  return csvResponse(`benchmark-responses_${f.from}_${f.to}.csv`, body, truncated)
}

export const analyticsExportHandler: PayloadHandler = async (req) => {
  if (!canSeeQa(req.user)) return forbidden()
  const sp = searchParamsOf(req)
  const f = parseFilters({ from: sp.from, to: sp.to })
  const metric = (METRICS as readonly string[]).includes(sp.metric ?? '') ? sp.metric : undefined
  const truncated: string[] = []
  const rows = await loadAnalytics(req.payload, req, f.from, f.to, truncated, metric)
  const body = toCsv(['day', 'metric', 'dim1', 'dim2', 'dim3', 'count'], rows.map((r) => [r.day, r.metric, r.dim1, r.dim2, r.dim3, r.count]))
  return csvResponse(`analytics-daily_${f.from}_${f.to}${metric ? `_${metric}` : ''}.csv`, body, truncated)
}
