import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * Nashr API’si kalitlari (SEC-02). Format: `puls_<muhit>_<kalitID>_<maxfiy>`
 *   muhit   — test | live (sinov va asosiy muhit kalitlari alohida; server faqat o‘z muhitinikini qabul qiladi)
 *   kalitID — 12 ta hex belgi: ochiq qism, jurnal va admin panelda ko‘rinadi
 *   maxfiy  — 32 tasodifiy bayt (base64url, 43 belgi): faqat SHA-256 xeshi saqlanadi
 * Sof modul: Payload’siz (unit testlar).
 */
export type KeyEnv = 'test' | 'live'
export const KEY_ENVS: readonly KeyEnv[] = ['test', 'live']

const KEY_RE = /^puls_(test|live)_([a-f0-9]{12})_([A-Za-z0-9_-]{43})$/

export type ParsedKey = { env: KeyEnv; keyId: string; secret: string }

export function parseKey(raw: string | null | undefined): ParsedKey | null {
  const m = KEY_RE.exec((raw ?? '').trim())
  return m ? { env: m[1] as KeyEnv, keyId: m[2]!, secret: m[3]! } : null
}

/** `Authorization: Bearer <kalit>` → kalit (bo‘lmasa null). */
export function bearer(header: string | null | undefined): string | null {
  const m = /^Bearer\s+(\S+)\s*$/i.exec(header ?? '')
  return m ? m[1]! : null
}

export const hashSecret = (secret: string) => createHash('sha256').update(secret, 'utf8').digest('hex')

/** Xeshlarni doimiy vaqtda solishtirish. */
export function secretMatches(secret: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !/^[a-f0-9]{64}$/.test(storedHash)) return false
  const a = Buffer.from(hashSecret(secret), 'hex')
  const b = Buffer.from(storedHash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

export function generateKey(env: KeyEnv): { key: string; keyId: string; secretHash: string } {
  const keyId = randomBytes(6).toString('hex')
  const secret = randomBytes(32).toString('base64url')
  return { key: `puls_${env}_${keyId}_${secret}`, keyId, secretHash: hashSecret(secret) }
}

/** Jurnal va xato javoblari uchun: faqat ochiq qism (maxfiy qism hech qachon chiqmaydi). */
export const publicKeyId = (raw: string | null | undefined): string | null => {
  const m = /^puls_(?:test|live)_([a-f0-9]{12})_/.exec((raw ?? '').trim())
  return m ? m[1]! : null
}
