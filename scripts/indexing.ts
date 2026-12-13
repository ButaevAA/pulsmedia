/**
 * Saytni qidiruv tizimlariga ochish / yopish (Sayt sozlamalari → “Indekslash yoqilgan”) va IndexNow.
 *
 *   status — hozirgi holat va nashr qilingan materiallar soni
 *   on     — indekslashni yoqadi (robots.txt darhol ochiladi); INDEXNOW_KEY bo‘lsa, bosh sahifalar va barcha
 *            nashr qilingan materiallar URL’larini IndexNow’ga (Bing, Yandex) yuboradi
 *   off    — indekslashni o‘chiradi (robots.txt: Disallow: /)
 *   ping   — faqat IndexNow’ga qayta yuborish
 *
 * Lokal: pnpm -s indexing status | Production: docker compose … exec app node indexing.mjs on
 * Faqat asosiy domendagi ishchi saytda yoqing (docs/DEPLOY.md).
 */
import { getPayload } from 'payload'

import config from '../src/payload.config'
import { articlePath } from '../src/hooks/articles'
import { locales, type Locale } from '../src/lib/i18n'
import { indexNowKey, submitIndexNow } from '../src/lib/indexnow'

const cmd = process.argv.slice(2).find((a) => ['status', 'on', 'off', 'ping'].includes(a.replace(/^--/, '')))?.replace(/^--/, '') ?? 'status'
const payload = await getPayload({ config })

const settings = (await payload.findGlobal({ slug: 'site-settings', depth: 0 })) as { indexingEnabled?: boolean; primaryDomain?: string }
const site = (process.env.NEXT_PUBLIC_SITE_URL || settings.primaryDomain || 'https://pulsnotes.uz').replace(/\/+$/, '')

async function liveUrls(): Promise<string[]> {
  const sections = await payload.find({ collection: 'sections', limit: 50, depth: 0, pagination: false })
  const keyById = new Map(sections.docs.map((s) => [String(s.id), (s as { key?: string }).key]))
  const urls = locales.map((l) => `${site}/${l}/`)
  for (const l of locales) {
    const res = await payload.find({
      collection: 'articles',
      locale: l as Locale,
      where: { and: [{ _status: { equals: 'published' } }, { liveLocales: { contains: l } }] },
      limit: 1000,
      depth: 0,
      pagination: false,
      select: { slug: true, section: true },
    })
    for (const d of res.docs as Array<{ slug?: string; section?: unknown }>) {
      const p = articlePath(l as Locale, keyById.get(String(d.section)), d.slug)
      if (p) urls.push(`${site}${p}`)
    }
  }
  return urls
}

async function ping() {
  const key = indexNowKey()
  const urls = await liveUrls()
  if (!key) {
    console.log(`IndexNow: INDEXNOW_KEY yo‘q — yuborilmadi (${urls.length} URL tayyor edi).`)
    return
  }
  await submitIndexNow(site, urls, { key, logger: { info: (m) => console.log(m), error: (m) => console.error(m) }, retryDelayMs: 5000 })
}

if (cmd === 'on' || cmd === 'off') {
  await payload.updateGlobal({ slug: 'site-settings', data: { indexingEnabled: cmd === 'on' } as never })
  console.log(`Indekslash: ${cmd === 'on' ? 'YOQILDI' : 'O‘CHIRILDI'} (${site}/robots.txt)`)
  if (cmd === 'on') await ping()
} else if (cmd === 'ping') {
  await ping()
} else {
  const urls = await liveUrls()
  console.log(`Sayt: ${site}\nIndekslash: ${settings.indexingEnabled ? 'yoqilgan' : 'o‘chiq'}\nIndexNow kaliti: ${indexNowKey() ? 'bor' : 'yo‘q'}\nNashrdagi URL’lar (bosh sahifalar bilan): ${urls.length}`)
  for (const u of urls) console.log(`  ${u}`)
}
process.exit(0)
