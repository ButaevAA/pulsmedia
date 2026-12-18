import { editorialRoute, methodNotAllowed, readJson } from '@/lib/editorial-api/handler'
import { EditorialError, validationError } from '@/lib/editorial-api/errors'
import { claimIdempotency, finishIdempotency, readIdempotencyKey, requestHash } from '@/lib/editorial-api/idempotency'
import { checkImage, createMedia, fetchAllowedFile, metaFromForm, parseMediaMeta, readMedia, serializeMedia } from '@/lib/editorial-api/media'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** Multipart chegarasi: fayl + matn maydonlari uchun qo‘shimcha 256 KB. */
const FORM_OVERHEAD = 256 * 1024

/**
 * POST /api/editorial/v1/media — haqiqiy surat yuklash (FR-01). Ruxsat: media:write. Idempotency-Key majburiy.
 *   multipart/form-data: file + source_url, credit, image_kind, alt_uz/ru/en, caption_uz/ru/en, rights, provenance_*
 *   application/json (ChatGPT GPT Actions): { openaiFileIdRefs: [{ download_link, … }], source_url, …, alt: { uz, ru, en } }
 */
export const POST = editorialRoute({ action: 'media.upload', scope: 'media:write' }, async (req, ctx) => {
  const idemKey = readIdempotencyKey(req.headers, true)!
  const type = req.headers.get('content-type') ?? ''
  const len = Number(req.headers.get('content-length') ?? 0)
  if (len > ctx.cfg.maxUploadBytes + FORM_OVERHEAD) throw new EditorialError(413, 'payload_too_large', `Upload is larger than ${ctx.cfg.maxUploadBytes} bytes.`)

  let file: Buffer
  let rawMeta: Record<string, unknown>
  if (/^multipart\/form-data\b/i.test(type)) {
    let form: FormData
    try {
      form = await req.formData()
    } catch {
      throw validationError([{ field: '(body)', code: 'invalid_multipart', message: 'Could not read multipart/form-data body.' }])
    }
    const f = form.get('file')
    if (!f || typeof f === 'string') throw validationError([{ field: 'file', code: 'required', message: 'Attach the image as the “file” form field.' }])
    if (f.size > ctx.cfg.maxUploadBytes) throw new EditorialError(413, 'payload_too_large', `File is larger than ${ctx.cfg.maxUploadBytes} bytes.`)
    file = Buffer.from(await f.arrayBuffer())
    rawMeta = metaFromForm(form)
  } else if (/^application\/json\b/i.test(type)) {
    const body = (await readJson(req, 200_000)) as Record<string, unknown>
    const refs = Array.isArray(body?.openaiFileIdRefs) ? (body.openaiFileIdRefs as Array<{ download_link?: string }>) : []
    if (refs.length !== 1 || typeof refs[0]?.download_link !== 'string') {
      throw validationError([{ field: 'openaiFileIdRefs', code: 'required', message: 'Send exactly one file in openaiFileIdRefs (or use multipart/form-data with a “file” field).' }])
    }
    rawMeta = body
    // Metama’lumot avval tekshiriladi: yaroqsiz so‘rov uchun fayl yuklab olinmaydi.
    const pre = parseMediaMeta(rawMeta)
    if (pre.errors.length) throw validationError(pre.errors)
    file = await fetchAllowedFile(refs[0].download_link, ctx.cfg)
  } else {
    throw new EditorialError(415, 'unsupported_media_type', 'Send multipart/form-data (field “file”) or application/json with openaiFileIdRefs.')
  }

  const meta = parseMediaMeta(rawMeta)
  if (meta.errors.length) throw validationError(meta.errors)
  const img = await checkImage(file, ctx.cfg)

  const owner = `svc:${ctx.client.serviceUser.id}`
  const hash = requestHash('media.upload', { file: img.sha256, meta: meta.value })
  const idem = await claimIdempotency(ctx.payload, owner, idemKey, 'media.upload', hash, ctx.cfg.idempotencyTtlHours)
  if ('replay' in idem) return { status: idem.replay.status, body: idem.replay.body, replay: true, mediaId: (idem.replay.body as { media_id?: number })?.media_id }
  let result: { status: number; body: unknown } | null = null
  try {
    const id = await createMedia(ctx, img, meta.value!)
    const doc = await readMedia(ctx.payload, id)
    result = { status: 201, body: serializeMedia(doc!, { original_format: img.format, original_width: img.width, original_height: img.height, sha256: img.sha256 }) }
    return { ...result, mediaId: id }
  } finally {
    await finishIdempotency(ctx.payload, idem.claim.id, result)
  }
})

export const GET = methodNotAllowed('POST')
export const PUT = GET
export const PATCH = GET
export const DELETE = GET
