/**
 * Draftlar sitemap, Google News sitemap va RSS’ga tushmasligini ishlab turgan server ustida tekshiradi (PLAN.md 12.3 PR 7: “draft sitemapda yo‘q”).
 * 1) hech qachon nashr qilinmagan draft material; 2) nashr qilingan materialning yangi draft versiyasi (sarlavha va slug o‘zgargan).
 * Ishga tushirish (server ishlab turganda, o‘z test bazangizda):
 *   FEEDS_BASE_URL=http://localhost:3220 PAYLOAD_DISABLE_JOBS=1 pnpm exec payload run scripts/smoke-feeds-drafts.ts
 * Oxirida yaratilgan draft va draft versiyalar o‘chiriladi.
 */
import { getPayload } from 'payload'
import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'

const BASE = (process.env.FEEDS_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '')
const MARK = 'draftfeedssmoke'
const payload = await getPayload({ config })
const started = new Date().toISOString()
let failed = 0

const section = (await payload.find({ collection: 'sections', where: { key: { equals: 'fintech' } }, limit: 1, depth: 0 })).docs[0]
const published = (await payload.find({ collection: 'articles', locale: 'uz', depth: 0, limit: 1, where: { and: [{ _status: { equals: 'published' } }, { liveLocales: { in: ['uz'] } }] } })).docs[0]
if (!section || !published) throw new Error('Seed ma’lumotlari topilmadi (pnpm seed && pnpm seed:v26).')

const draft = await payload.create({
  collection: 'articles',
  draft: true,
  locale: 'uz',
  data: { title: `${MARK} never published`, slug: `${MARK}-new`, section: section.id, _status: 'draft', publishedAt: new Date().toISOString() } as never,
})
await payload.update({ collection: 'articles', id: published.id, draft: true, locale: 'uz', data: { title: `${MARK} changed title`, slug: `${MARK}-changed` } as never })

try {
  const urls = ['/sitemap.xml', '/sitemaps/uz-articles.xml', '/sitemaps/uz-pages.xml', '/news-sitemap.xml', '/uz/rss.xml', '/uz/fintex/rss.xml']
  for (const path of urls) {
    const res = await fetch(BASE + path)
    const body = await res.text()
    const ok = res.ok && !body.toLowerCase().includes(MARK)
    if (!ok) failed++
    console.log(`${ok ? '✓' : '✗'} ${path}: ${res.status}, draft ${body.toLowerCase().includes(MARK) ? 'BOR' : 'yo‘q'}`)
  }
  const arts = await (await fetch(BASE + '/sitemaps/uz-articles.xml')).text()
  const stillLive = arts.includes(`/${published.slug}/`)
  if (!stillLive) failed++
  console.log(`${stillLive ? '✓' : '✗'} nashr qilingan versiya (${published.slug}) sitemapda qoladi`)
} finally {
  await payload.delete({ collection: 'articles', id: draft.id })
  await payload.db.deleteVersions({ collection: 'articles', where: { and: [{ parent: { equals: published.id } }, { createdAt: { greater_than_equal: started } }] } })
  // Oldingi (nashr qilingan) versiya yana “oxirgi” bo‘ladi, admin draftni ko‘rsatmaydi.
  const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<unknown> } }).drizzle
  await db.execute(sql`UPDATE _articles_v SET latest = true WHERE id = (SELECT id FROM _articles_v WHERE parent_id = ${published.id} ORDER BY created_at DESC LIMIT 1)`)
}
console.log(failed ? `✗ ${failed} ta tekshiruv o‘tmadi` : '✓ draftlar topilish fayllarida yo‘q')
process.exit(failed ? 1 : 0)
