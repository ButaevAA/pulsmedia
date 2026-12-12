import { createHash } from 'node:crypto'

import type { PayloadHandler } from 'payload'

import { createVerifier, defaultVerifyDeps, foldCrawl, parseCaddyJsonLine, tallyHit, type CrawlTally } from './crawlers'
import { tashkentDay } from './metrics'

const MAX_BYTES = 50 * 1024 * 1024
const MAX_LINE = 64 * 1024
/** Bitta importda tekshiriladigan noyob (bot, IP) juftlari chegarasi; qolganlari unverified. */
const MAX_VERIFY = 5000

const role = (u: unknown) => (u as { role?: string } | null | undefined)?.role ?? ''
const json = (body: unknown, status: number) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** Faylni qatorma-qator o‘qiydi: sha256, qatorlar soni va bot yig‘masi. */
export async function scanLog(stream: ReadableStream<Uint8Array>, tally: CrawlTally) {
  const hash = createHash('sha256')
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  let lines = 0
  let skipped = 0
  let botHits = 0
  let bytes = 0
  let from = ''
  let to = ''
  const take = (line: string) => {
    if (!line.trim()) return
    lines += 1
    const hit = line.length > MAX_LINE ? null : parseCaddyJsonLine(line)
    if (!hit) return void (skipped += 1)
    if (tallyHit(tally, hit)) botHits += 1
    const d = tashkentDay(hit.ts)
    if (!from || d < from) from = d
    if (!to || d > to) to = d
  }
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > MAX_BYTES) throw Object.assign(new Error('too_large'), { status: 413 })
    hash.update(value)
    buf += decoder.decode(value, { stream: true })
    let nl: number
    while ((nl = buf.indexOf('\n')) >= 0) {
      take(buf.slice(0, nl))
      buf = buf.slice(nl + 1)
    }
  }
  buf += decoder.decode()
  take(buf)
  return { sha256: hash.digest('hex'), lines, skipped, botHits, from, to }
}

/**
 * POST /api/analytics-daily/import-crawl/ — multipart `file` (Caddy JSON access log, ≤ 50 MB).
 * Faqat admin/muharrir. Bir xil fayl (sha256) qayta yuklansa — 409.
 */
export const crawlImportHandler: PayloadHandler = async (req) => {
  if (!['admin', 'editor'].includes(role(req.user))) return json({ error: 'Forbidden' }, 403)
  const len = Number(req.headers.get('content-length') || 0)
  if (len > MAX_BYTES + 1024 * 1024) return json({ error: 'Fayl 50 MB dan katta' }, 413)
  let file: File | null = null
  try {
    const form = await req.formData!()
    const f = form.get('file')
    file = f && typeof f === 'object' ? (f as File) : null
  } catch {
    file = null
  }
  if (!file) return json({ error: 'multipart/form-data “file” maydoni kutilgan' }, 400)
  if (file.size > MAX_BYTES) return json({ error: 'Fayl 50 MB dan katta' }, 413)

  const tally: CrawlTally = new Map()
  let scan: Awaited<ReturnType<typeof scanLog>>
  try {
    scan = await scanLog(file.stream(), tally)
  } catch (e) {
    const status = (e as { status?: number }).status === 413 ? 413 : 400
    return json({ error: status === 413 ? 'Fayl 50 MB dan katta' : 'Faylni o‘qib bo‘lmadi' }, status)
  }
  const payload = req.payload
  const dup = await payload.find({ collection: 'crawl-imports', where: { sha256: { equals: scan.sha256 } }, limit: 1, depth: 0, overrideAccess: true })
  if (dup.docs.length) return json({ error: 'Bu fayl allaqachon import qilingan', importId: dup.docs[0]!.id }, 409)

  // Tekshiruv: noyob (bot, IP) juftlari keshlanadi; chegaradan oshganlari unverified.
  const verifier = createVerifier(await defaultVerifyDeps())
  const seen = new Set<string>()
  const rows = await foldCrawl(tally, (bot, ip) => {
    const k = `${bot} ${ip}`
    if (!seen.has(k)) {
      if (seen.size >= MAX_VERIFY) return Promise.resolve(false)
      seen.add(k)
    }
    return verifier.verify(bot, ip)
  })
  tally.clear()
  const verifiedHits = rows.filter((r) => r.dim2 === 'verified').reduce((s, r) => s + r.count, 0)

  // Avval import yozuvi (sha256 noyob — parallel qayta yuklash ham 409), keyin hisoblagichlar.
  let record: { id: number | string }
  try {
    record = await payload.create({
      collection: 'crawl-imports',
      data: {
        sha256: scan.sha256,
        filename: (file.name || 'access.json').slice(0, 200),
        lines: scan.lines,
        botHits: scan.botHits,
        verifiedHits,
        skipped: scan.skipped,
        periodFrom: scan.from || null,
        periodTo: scan.to || null,
        verificationNotes: verifier.listStatus(),
        createdBy: (req.user as { id: number }).id,
      },
      depth: 0,
      overrideAccess: true,
    })
  } catch {
    return json({ error: 'Bu fayl allaqachon import qilingan' }, 409)
  }
  try {
    const { upsertCounts } = await import('./record')
    await upsertCounts(rows)
  } catch (e) {
    await payload.delete({ collection: 'crawl-imports', id: record.id, overrideAccess: true }).catch(() => undefined)
    console.warn('[analytics] crawl importi yozilmadi:', (e as Error)?.message ?? e)
    return json({ error: 'Hisoblagichlarni yozib bo‘lmadi' }, 500)
  }
  return json(
    { ok: true, importId: record.id, lines: scan.lines, skipped: scan.skipped, botHits: scan.botHits, verifiedHits, rows: rows.length, period: { from: scan.from, to: scan.to }, ipLists: verifier.listStatus() },
    201,
  )
}
