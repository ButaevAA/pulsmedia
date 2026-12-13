import type { Payload } from 'payload'

/** Belgi (marker) bilan yaratilgan hamma E2E yozuvlarini o‘chiradi: materiallar va ularning jurnallari, redirectlar, foydalanuvchilar, mavzu, tashkilot. */
export async function cleanup(payload: Payload, marker: string) {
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
  await payload.delete({ collection: 'users', where: { email: { contains: marker } } })
  await payload.delete({ collection: 'topics', where: { slug: { contains: marker } } })
  await payload.delete({ collection: 'organizations', where: { slug: { contains: marker } } })
  return { articles: ids.length, users: users.length }
}
