import type { Payload } from 'payload'

import { publicKeyId } from '../../../src/lib/editorial-api/keys'

/** Belgi (marker) bilan yaratilgan hamma E2E yozuvlarini o‘chiradi: materiallar va ularning jurnallari, redirectlar, foydalanuvchilar, mavzu, tashkilot. */
export async function cleanup(payload: Payload, marker: string, testKeyIds?: string[]) {
  const articles = await payload.find({ collection: 'articles', where: { title: { contains: marker } }, draft: true, depth: 0, limit: 500, locale: 'uz' })
  const ids = articles.docs.map((d) => d.id)
  const users = (await payload.find({ collection: 'users', where: { email: { contains: marker } }, depth: 0, limit: 50 })).docs.map((u) => u.id)
  const byUser = users.length ? [{ user: { in: users } }] : []
  if (ids.length) {
    await payload.delete({ collection: 'seo-geo-audits', where: { or: [{ article: { in: ids } }, ...byUser] } })
    await payload.delete({ collection: 'audit-log', where: { article: { in: ids } } })
    await payload.delete({ collection: 'payload-jobs', where: { 'input.doc.value': { in: ids.map(String) } } }).catch(() => null)
    await payload.delete({ collection: 'articles', where: { id: { in: ids } } })
  }
  await payload.delete({ collection: 'audit-log', where: { or: [...byUser, ...(users.length ? [{ targetUser: { in: users } }] : []), { summary: { contains: marker } }] } })
  await payload.delete({ collection: 'redirects', where: { or: [{ to: { contains: marker } }, { from: { contains: marker } }] } })
  // Nashr API’si: kalitlar (servis hisobiga bog‘langan), jurnal, idempotentlik yozuvlari, API orqali yuklangan suratlar.
  if (users.length) {
    await payload.delete({ collection: 'editorial-api-log', where: { serviceUser: { in: users } } })
    await payload.delete({ collection: 'editorial-api-idempotency', where: { keyId: { in: users.map((u) => `svc:${u}`) } } })
    await payload.delete({ collection: 'editorial-api-keys', where: { serviceUser: { in: users } } })
  }
  // Kalitsiz/yaroqsiz kalit bilan qilingan urinishlar (servis hisobisiz) — test kalitlari ID’si bo‘yicha.
  const keyIds = (await payload.find({ collection: 'editorial-api-keys', where: { name: { contains: marker } }, depth: 0, limit: 50, overrideAccess: true })).docs.map((k) => (k as { keyId: string }).keyId)
  const extra = keyIds.concat(testKeyIds ?? [])
  if (extra.length) await payload.delete({ collection: 'editorial-api-log', where: { keyId: { in: extra } } })
  await payload.delete({ collection: 'editorial-api-keys', where: { name: { contains: marker } } })
  await payload.delete({ collection: 'media', where: { alt: { contains: marker } }, locale: 'uz' })
  await payload.delete({ collection: 'users', where: { email: { contains: marker } } })
  await payload.delete({ collection: 'topics', where: { slug: { contains: marker } } })
  await payload.delete({ collection: 'organizations', where: { slug: { contains: marker } } })
  return { articles: ids.length, users: users.length }
}

/** Holat faylidagi test kalitlarining ochiq ID’lari (jurnaldagi yaroqsiz-kalit urinishlarini tozalash uchun). */
export function stateKeyIds(state: { api?: { keys?: Record<string, string> } } | null | undefined): string[] {
  return Object.values(state?.api?.keys ?? {})
    .map((k) => publicKeyId(k))
    .filter((k): k is string => !!k)
}
