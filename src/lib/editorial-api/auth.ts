import 'server-only'

import type { Payload } from 'payload'

import type { EditorialConfig } from './config'
import { EditorialError } from './errors'
import { bearer, parseKey, secretMatches, type KeyEnv } from './keys'
import { isScope, type EditorialScope } from './scopes'

export type ServiceUser = { id: number; email: string; name?: string | null; role?: string; serviceAccount?: boolean | null }

export type Client = {
  keyDocId: number
  keyId: string
  name: string
  env: KeyEnv
  scopes: EditorialScope[]
  expiresAt: string | null
  serviceUser: ServiceUser
}

/** Oxirgi foydalanish vaqtini har so‘rovda emas, 5 daqiqada bir yozish (2 CPU’li server). */
const LAST_USED_EVERY_MS = 5 * 60_000

/**
 * `Authorization: Bearer puls_<env>_<id>_<maxfiy>` → mijoz. Xato javoblarida kalit yoki uning qismi qaytarilmaydi.
 * Tartib: format → muhit → kalit ID → xesh (doimiy vaqt) → bekor qilingan → muddati → servis hisobi.
 */
export async function authenticate(payload: Payload, headers: Headers, cfg: EditorialConfig): Promise<Client> {
  const raw = bearer(headers.get('authorization'))
  if (!raw) throw new EditorialError(401, 'unauthorized', 'Missing API key. Send it as “Authorization: Bearer <key>”.')
  const parsed = parseKey(raw)
  const invalid = () => new EditorialError(401, 'invalid_api_key', 'Invalid API key.')
  if (!parsed) throw invalid()
  // Boshqa muhit kaliti (test kaliti asosiy saytda yoki aksincha) — oddiy “yaroqsiz” (qaysi muhit ekanini aytmaymiz).
  if (parsed.env !== cfg.env) throw invalid()
  const found = await payload.find({
    collection: 'editorial-api-keys',
    where: { keyId: { equals: parsed.keyId } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
  })
  const doc = found.docs[0] as unknown as
    | { id: number; keyId: string; name: string; secretHash?: string; environment: KeyEnv; scopes?: string[]; serviceUser: number | { id: number }; expiresAt?: string | null; revoked?: boolean | null; revokedAt?: string | null; lastUsedAt?: string | null }
    | undefined
  if (!doc || doc.environment !== cfg.env || !secretMatches(parsed.secret, doc.secretHash)) throw invalid()
  const userId = typeof doc.serviceUser === 'object' ? doc.serviceUser.id : doc.serviceUser
  // Jurnal uchun: kalit to‘g‘ri, lekin bekor/muddati o‘tgan bo‘lsa ham qaysi kalit va servis hisobi ekani yoziladi.
  const audit = { apiKey: doc.id, serviceUser: userId }
  if (doc.revoked || doc.revokedAt) throw Object.assign(new EditorialError(401, 'api_key_revoked', 'This API key has been revoked.'), { audit })
  if (doc.expiresAt && new Date(doc.expiresAt).getTime() <= Date.now()) throw Object.assign(new EditorialError(401, 'api_key_expired', 'This API key has expired.'), { audit })
  const user = (await payload.findByID({ collection: 'users', id: userId, depth: 0, overrideAccess: true }).catch(() => null)) as ServiceUser | null
  // Kalit faqat “servis hisobi” belgilangan foydalanuvchiga bog‘lanadi (oddiy muharrir hisobiga emas).
  if (!user?.serviceAccount) throw Object.assign(new EditorialError(403, 'forbidden', 'The API key is not linked to an active service account.'), { audit })
  if (!doc.lastUsedAt || Date.now() - new Date(doc.lastUsedAt).getTime() > LAST_USED_EVERY_MS) {
    await payload
      .update({ collection: 'editorial-api-keys', id: doc.id, data: { lastUsedAt: new Date().toISOString() } as never, depth: 0, overrideAccess: true })
      .catch(() => null)
  }
  return {
    keyDocId: doc.id,
    keyId: doc.keyId,
    name: doc.name,
    env: doc.environment,
    scopes: (doc.scopes ?? []).filter(isScope),
    expiresAt: doc.expiresAt ?? null,
    serviceUser: user,
  }
}

export function requireScope(client: Client, needed: EditorialScope | readonly EditorialScope[]) {
  const list = Array.isArray(needed) ? needed : [needed]
  if (!list.some((s) => client.scopes.includes(s))) {
    throw new EditorialError(403, 'insufficient_scope', `This API key lacks the required permission: ${list.join(' or ')}.`, undefined, { required_scope: list })
  }
}

/**
 * Local API uchun foydalanuvchi. Qoralama amallari “author” huquqi bilan bajariladi (CMS hook’lari ham nashrga yo‘l qo‘ymaydi);
 * nashr — faqat `articles:publish` tekshirilgandan keyin “editor” huquqi bilan, bitta amal uchun.
 * Bazadagi rol o‘zgarmaydi (servis hisobi CMS’ga kira olmaydi).
 */
export function actingUser(client: Client, role: 'author' | 'editor') {
  return { ...client.serviceUser, role, collection: 'users' } as never
}
