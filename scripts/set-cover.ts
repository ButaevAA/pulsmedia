/**
 * Bir martalik: e’lon qilingan maqolalarga muqova qo‘yish (nashr API’si chiqqan maqolani tahrirlamaydi).
 *   node set-cover.mjs <papka> as=<admin email>          — papkada covers.json va rasmlar
 * covers.json: { items: [{ article, file, alt{uz,ru,en}, caption{uz,ru,en}, credit, rights, usageBasis }] }
 * Har maqola: yangi media (uch tilda alt/izoh, kredit, tekshiruv yozuvi) → faqat `cover` maydoni yangilanadi.
 * Matn, slug, nashr holati o‘zgarmaydi. Xato bo‘lsa o‘sha maqola o‘zgarmaydi.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { getPayload } from 'payload'

import config from '../src/payload.config'

type L = 'uz' | 'ru' | 'en'
type Item = { article: number; file: string; alt: Record<L, string>; caption: Record<L, string>; credit: string; rights: string; usageBasis: string }

const [dir, ...rest] = process.argv.slice(2)
const asEmail = rest.find((a) => a.startsWith('as='))?.slice(3)
if (!dir || !asEmail) {
  console.error('Foydalanish: node set-cover.mjs <papka> as=<admin email>')
  process.exit(2)
}
const { items } = JSON.parse(readFileSync(join(dir, 'covers.json'), 'utf8')) as { items: Item[] }
const payload = await getPayload({ config })
const u = await payload.find({ collection: 'users', where: { email: { equals: asEmail.toLowerCase() } }, limit: 1, depth: 0 })
const user = u.docs[0] as unknown as { id: number; role?: string; name?: string; email: string } | undefined
if (!user || (user.role !== 'admin' && user.role !== 'editor')) throw new Error(`${asEmail}: admin yoki muharrir kerak`)
const as = { user: { ...user, collection: 'users' } as never }
let fail = 0
for (const it of items) {
  try {
    const art = (await payload.findByID({ collection: 'articles', id: it.article, depth: 0, locale: 'uz' })) as { id: number; _status?: string; title?: string }
    const buf = readFileSync(join(dir, it.file))
    const media = await payload.create({
      collection: 'media',
      locale: 'uz',
      data: {
        alt: it.alt.uz,
        caption: it.caption.uz,
        credit: it.credit,
        rights: it.rights,
        isAIIllustration: false,
        provenance: { checkedBy: user.name || user.email, checkedAt: new Date().toISOString(), usageBasis: it.usageBasis },
      } as never,
      file: { data: buf, mimetype: 'image/png', name: it.file, size: buf.length },
    })
    for (const l of ['ru', 'en'] as const) {
      await payload.update({ collection: 'media', id: media.id, locale: l, data: { alt: it.alt[l], caption: it.caption[l] } as never })
    }
    try {
      await payload.update({ collection: 'articles', id: art.id, data: { cover: media.id } as never, ...as })
    } catch (e) {
      // Maqola o‘zgarmadi — yangi media yetim qolmasin.
      await payload.delete({ collection: 'media', id: media.id }).catch(() => null)
      throw e
    }
    const after = (await payload.findByID({ collection: 'articles', id: art.id, depth: 0 })) as { cover?: number | { id: number }; _status?: string }
    const cid = typeof after.cover === 'object' ? after.cover?.id : after.cover
    console.log(`${it.article}: muqova → media ${media.id} (${cid === media.id ? 'OK' : 'TEKSHIR'}), holat ${after._status} — ${art.title}`)
  } catch (e) {
    fail++
    console.error(`${it.article}: XATO — ${(e as Error).message}`)
  }
}
await payload.db.destroy?.()
process.exit(fail ? 1 : 0)
