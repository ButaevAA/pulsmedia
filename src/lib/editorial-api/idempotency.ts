import 'server-only'

import { createHash } from 'node:crypto'

import type { Payload } from 'payload'

import { EditorialError } from './errors'

/**
 * Idempotentlik (Idempotency-Key): bir xil kalit + bir xil so‘rov → avvalgi javob (takror yaratilmaydi);
 * bir xil kalit + boshqa mazmun → 409. Kalit servis hisobi bo‘yicha (kalit almashtirilsa ham takrorlar taniladi).
 * Yozuvlar TTL (standart 24 soat) dan keyin o‘chiriladi. Faqat muvaffaqiyatli (2xx) javob saqlanadi: xato javobidan keyin
 * qoralamani tuzatib, o‘sha kalit bilan qayta urinish mumkin.
 */
export const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9_\-:.]{8,200}$/

export type Stored = { status: number; body: unknown }

export function readIdempotencyKey(headers: Headers, required: boolean): string | null {
  const k = headers.get('idempotency-key')?.trim()
  if (!k) {
    if (required) throw new EditorialError(400, 'idempotency_key_required', 'Send an Idempotency-Key header (8–200 characters: letters, digits, _ - : .), e.g. a UUID. Reuse it only to retry the same request.')
    return null
  }
  if (!IDEMPOTENCY_KEY_RE.test(k)) throw new EditorialError(400, 'idempotency_key_required', 'Idempotency-Key must be 8–200 characters: letters, digits, _ - : .')
  return k
}

/** So‘rov “barmoq izi”: amal + kanonik JSON (kalitlar tartiblangan) yoki fayl xeshi. */
export function requestHash(operation: string, parts: unknown): string {
  return createHash('sha256').update(operation).update('\n').update(canonical(parts)).digest('hex')
}

export function canonical(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null)
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`
  return `{${Object.keys(v as object)
    .sort()
    .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`)
    .join(',')}}`
}

type Row = { id: number; operation: string; requestHash: string; state: 'pending' | 'done'; status?: number | null; response?: unknown; expiresAt: string }

export type IdemHandle = { replay: Stored } | { claim: { id: number } }

export async function claimIdempotency(payload: Payload, owner: string, key: string, operation: string, hash: string, ttlHours: number): Promise<IdemHandle> {
  const now = new Date()
  // Muddati o‘tganlarni vaqti-vaqti bilan tozalash (har ~20-so‘rovda).
  if (Math.random() < 0.05) {
    await payload.delete({ collection: 'editorial-api-idempotency', where: { expiresAt: { less_than: now.toISOString() } }, overrideAccess: true }).catch(() => null)
  }
  const find = async () =>
    (await payload.find({ collection: 'editorial-api-idempotency', where: { and: [{ keyId: { equals: owner } }, { idemKey: { equals: key } }] }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as unknown as Row | undefined
  let row = await find()
  if (row && new Date(row.expiresAt) <= now) {
    await payload.delete({ collection: 'editorial-api-idempotency', id: row.id, overrideAccess: true }).catch(() => null)
    row = undefined
  }
  if (!row) {
    try {
      const created = await payload.create({
        collection: 'editorial-api-idempotency',
        data: { keyId: owner, idemKey: key, operation, requestHash: hash, state: 'pending', expiresAt: new Date(now.getTime() + ttlHours * 3600e3).toISOString() } as never,
        depth: 0,
        overrideAccess: true,
      })
      return { claim: { id: created.id as number } }
    } catch {
      // Unikal indeks: parallel so‘rov shu kalitni hozirgina egalladi.
      row = await find()
      if (!row) throw new EditorialError(409, 'idempotency_in_progress', 'A request with this Idempotency-Key is already in progress. Retry later.')
    }
  }
  if (row.operation !== operation || row.requestHash !== hash) {
    throw new EditorialError(409, 'idempotency_key_reused', 'This Idempotency-Key was already used for a different request. Use a new key for new content.')
  }
  if (row.state !== 'done') throw new EditorialError(409, 'idempotency_in_progress', 'A request with this Idempotency-Key is still in progress. Retry in a few seconds.')
  return { replay: { status: row.status ?? 200, body: row.response } }
}

export async function finishIdempotency(payload: Payload, claimId: number, result: Stored | null) {
  if (!result || result.status >= 300) {
    await payload.delete({ collection: 'editorial-api-idempotency', id: claimId, overrideAccess: true }).catch(() => null)
    return
  }
  await payload
    .update({ collection: 'editorial-api-idempotency', id: claimId, data: { state: 'done', status: result.status, response: result.body } as never, depth: 0, overrideAccess: true })
    .catch(() => null)
}
