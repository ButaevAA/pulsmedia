import 'server-only'

import { createHash } from 'node:crypto'

import { commitTransaction, createLocalReq, initTransaction, killTransaction, type Payload } from 'payload'
import sharp from 'sharp'

import { fileUrl } from '../jsonld'
import { actingUser } from './auth'
import type { EditorialConfig } from './config'
import { EditorialError, validationError, type FieldError } from './errors'
import type { Ctx } from './handler'
import { EXT, MIME, sniffImage, type ImageFormat } from './image'
import type { MediaMeta } from './media-meta'
import { LANGS, type Lang } from './validate'

export { metaFromForm, parseMediaMeta, type MediaMeta } from './media-meta'

/**
 * FR-01 — muqova surati: JPEG / PNG / WebP (tur fayl mazmunidan), hajm va piksel chegaralari sozlamada.
 * Surat yozuvi: source_url, credit, image_kind, UZ/RU/EN alt (majburiy), caption, kelib chiqish tekshiruvi.
 * Fayl CMS media kutubxonasiga (Payload) yoziladi — ikkinchi ombor yo‘q; uch til bitta media_id’dan foydalanadi.
 */

export type CheckedImage = { buf: Buffer; format: ImageFormat; width: number; height: number; sha256: string }

/** Fayl: hajm (413), tur (422, mazmundan), o‘lcham va piksel chegarasi (413 / 422). */
export async function checkImage(buf: Buffer, cfg: EditorialConfig): Promise<CheckedImage> {
  if (buf.length > cfg.maxUploadBytes) throw new EditorialError(413, 'payload_too_large', `File is larger than ${cfg.maxUploadBytes} bytes.`)
  if (!buf.length) throw validationError([{ field: 'file', code: 'required', message: 'File is empty.' }])
  const format = sniffImage(buf)
  if (!format) throw validationError([{ field: 'file', code: 'invalid_file_type', message: 'Only JPEG, PNG and WebP images are accepted (checked from the file content).' }])
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>
  try {
    // limitInputPixels: dekompressiya bombasidan himoya (sharp o‘zi rad etadi).
    meta = await sharp(buf, { limitInputPixels: cfg.maxPixels, failOn: 'error' }).metadata()
  } catch (e) {
    if (/pixel limit/i.test(String((e as Error).message))) throw new EditorialError(413, 'payload_too_large', `Image has more than ${cfg.maxPixels} pixels.`)
    throw validationError([{ field: 'file', code: 'invalid_image', message: 'The file could not be read as an image.' }])
  }
  const width = meta.width ?? 0
  const height = meta.height ?? 0
  if ((String(meta.format) === 'jpg' ? 'jpeg' : String(meta.format)) !== format) throw validationError([{ field: 'file', code: 'invalid_file_type', message: 'File content does not match a single JPEG, PNG or WebP image.' }])
  if (width * height > cfg.maxPixels) throw new EditorialError(413, 'payload_too_large', `Image has more than ${cfg.maxPixels} pixels.`)
  if (width < cfg.minWidth || height < cfg.minHeight) {
    throw validationError([{ field: 'file', code: 'image_too_small', message: `Image must be at least ${cfg.minWidth}×${cfg.minHeight} px (got ${width}×${height}).` }])
  }
  if ((meta.pages ?? 1) > 1) throw validationError([{ field: 'file', code: 'invalid_image', message: 'Animated or multi-page images are not accepted.' }])
  return { buf, format, width, height, sha256: createHash('sha256').update(buf).digest('hex') }
}

/**
 * ChatGPT GPT Actions fayl yuborish usuli (openaiFileIdRefs): server faylni `download_link` dan oladi.
 * SSRF himoyasi: faqat https, faqat ruxsat etilgan hostlar (EDITORIAL_API_FILE_FETCH_HOSTS), har yo‘naltirish qayta tekshiriladi,
 * hajm o‘qish paytida cheklanadi, vaqt chegarasi 20 s.
 */
export async function fetchAllowedFile(link: string, cfg: EditorialConfig): Promise<Buffer> {
  let url = link
  for (let hop = 0; hop < 4; hop++) {
    let u: URL
    try {
      u = new URL(url)
    } catch {
      throw validationError([{ field: 'openaiFileIdRefs[0].download_link', code: 'invalid_url', message: 'Invalid download_link.' }])
    }
    const host = u.hostname.toLowerCase()
    if (u.protocol !== 'https:' || !cfg.fileFetchHosts.some((h) => host === h || host.endsWith(`.${h}`))) {
      throw validationError([{ field: 'openaiFileIdRefs[0].download_link', code: 'host_not_allowed', message: 'download_link host is not allowed for server-side download. Upload the file as multipart/form-data instead.' }])
    }
    const res = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(20_000) }).catch(() => null)
    if (!res) throw validationError([{ field: 'openaiFileIdRefs[0].download_link', code: 'download_failed', message: 'Could not download the file.' }])
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = new URL(res.headers.get('location')!, u).toString()
      continue
    }
    if (!res.ok || !res.body) throw validationError([{ field: 'openaiFileIdRefs[0].download_link', code: 'download_failed', message: `Could not download the file (HTTP ${res.status}).` }])
    const declared = Number(res.headers.get('content-length') ?? 0)
    if (declared > cfg.maxUploadBytes) throw new EditorialError(413, 'payload_too_large', `File is larger than ${cfg.maxUploadBytes} bytes.`)
    const chunks: Uint8Array[] = []
    let total = 0
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.length
      if (total > cfg.maxUploadBytes) {
        await reader.cancel().catch(() => null)
        throw new EditorialError(413, 'payload_too_large', `File is larger than ${cfg.maxUploadBytes} bytes.`)
      }
      chunks.push(value)
    }
    return Buffer.concat(chunks)
  }
  throw validationError([{ field: 'openaiFileIdRefs[0].download_link', code: 'download_failed', message: 'Too many redirects.' }])
}

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')
const absUrl = (u: string | null | undefined) => (u ? (/^https?:\/\//.test(u) ? fileUrl(u) : SITE + fileUrl(u)) : null)

type MediaDoc = {
  id: number
  url?: string | null
  filename?: string | null
  mimeType?: string | null
  filesize?: number | null
  width?: number | null
  height?: number | null
  alt?: Partial<Record<Lang, string | null>> | string | null
  caption?: Partial<Record<Lang, string | null>> | string | null
  credit?: string | null
  rights?: string | null
  sourceUrl?: string | null
  imageKind?: string | null
  isAIIllustration?: boolean | null
  uploadedVia?: string | null
  provenance?: { checkedBy?: string | null; checkedAt?: string | null; usageBasis?: string | null } | null
  createdAt?: string
}

const loc = (v: MediaDoc['alt']): Partial<Record<Lang, string | null>> => (v && typeof v === 'object' ? v : {})

export function serializeMedia(m: MediaDoc, extra: Record<string, unknown> = {}) {
  return {
    media_id: m.id,
    url: absUrl(m.url),
    format: (m.mimeType ?? '').replace('image/', '') || null,
    mime_type: m.mimeType ?? null,
    width: m.width ?? null,
    height: m.height ?? null,
    bytes: m.filesize ?? null,
    source_url: m.sourceUrl ?? null,
    credit: m.credit ?? null,
    image_kind: m.imageKind ?? null,
    rights: m.rights ?? null,
    is_ai_illustration: !!m.isAIIllustration,
    alt: Object.fromEntries(LANGS.map((l) => [l, loc(m.alt)[l] ?? null])),
    caption: Object.fromEntries(LANGS.map((l) => [l, loc(m.caption)[l] ?? null])),
    provenance: { checked_by: m.provenance?.checkedBy ?? null, checked_at: m.provenance?.checkedAt ?? null, usage_basis: m.provenance?.usageBasis ?? null },
    uploaded_via: m.uploadedVia ?? 'cms',
    created_at: m.createdAt ?? null,
    ...extra,
  }
}

export async function readMedia(payload: Payload, id: number) {
  return (await payload.findByID({ collection: 'media', id, locale: 'all', depth: 0, overrideAccess: true }).catch(() => null)) as MediaDoc | null
}

/** Media yozuvini yaratish (bitta tranzaksiya: fayl + uch tildagi alt/caption). */
export async function createMedia(ctx: Ctx, img: CheckedImage, meta: MediaMeta) {
  const { payload } = ctx
  const req = await createLocalReq({ user: actingUser(ctx.client, 'author') }, payload)
  await initTransaction(req)
  try {
    const name = `api-${img.sha256.slice(0, 16)}.${EXT[img.format]}`
    const base = {
      credit: meta.credit,
      rights: meta.rights,
      sourceUrl: meta.source_url,
      imageKind: meta.image_kind,
      isAIIllustration: false,
      uploadedVia: 'editorial_api',
      provenance: { checkedBy: meta.provenance.checked_by, checkedAt: meta.provenance.checked_at, usageBasis: meta.provenance.usage_basis },
    }
    const doc = await payload.create({
      collection: 'media',
      locale: 'uz',
      data: { ...base, alt: meta.alt.uz, caption: meta.caption.uz ?? null } as never,
      file: { data: img.buf, mimetype: MIME[img.format], name, size: img.buf.length },
      overrideAccess: false,
      req,
    })
    for (const l of ['ru', 'en'] as const) {
      await payload.update({ collection: 'media', id: doc.id, locale: l, data: { alt: meta.alt[l], caption: meta.caption[l] ?? null } as never, overrideAccess: false, req })
    }
    await commitTransaction(req)
    return doc.id as number
  } catch (e) {
    await killTransaction(req)
    throw e
  }
}
