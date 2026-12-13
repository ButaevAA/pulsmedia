/**
 * AC-01, AC-13: muharrir admin REST orqali material yaratadi va nashr qiladi (nashr darvozasi: tasdiq + jurnalga
 * yoziladigan istisno), keyin u HTML, Markdown, Public API, ro‘yxat, RSS va sitemap’da ko‘rinadi; tuzatish hamma
 * joyda ko‘rinadi; nashrdan olinganda hamma joydan yo‘qoladi. Draft hech qachon hech qayerda ko‘rinmaydi.
 *
 * Sitemap: /sitemaps/{til}-articles.xml marshruti `dynamic = 'force-dynamic'` (src/app/(frontend)/sitemaps/[name]/route.ts),
 * kesh yo‘q — to‘g‘ridan-to‘g‘ri tekshiriladi. RSS (/{til}/rss.xml) ham force-dynamic. Maqola sahifasi ISR (1800 s),
 * nashr/tuzatish/nashrdan olishda hook revalidatePath qiladi — shuning uchun bir necha urinish bilan tekshiriladi.
 */
import { expect, test, type APIRequestContext } from '@playwright/test'

import { adminHeaders, BASE, eventually, goodArticle, HUB_HOST, login, state } from './helpers'

test.describe.configure({ mode: 'serial' })

const s = state()
/** Har ishga tushirishda yangi slug (qayta ishga tushirishda slug to‘qnashmasin); belgi (marker) saqlanadi. */
const run = Date.now().toString(36)
let token = ''
let pub: { id: number; slug: string; title: string; lead: string; path: string }
let draft: { id: number; slug: string; title: string; path: string }

const get = (request: APIRequestContext, path: string, headers: Record<string, string> = {}) => request.get(`${BASE}${path}`, { headers, maxRedirects: 0 })
const md = (request: APIRequestContext, path: string) => get(request, path, { Accept: 'text/markdown' })
const api = (request: APIRequestContext, path: string) => get(request, path, { 'X-Forwarded-For': `10.14.${Number(s.stamp.slice(-3)) % 250}.1` })
const text = async (request: APIRequestContext, path: string, headers: Record<string, string> = {}) => (await get(request, path, headers)).text()

async function rest(request: APIRequestContext, method: 'POST' | 'PATCH', path: string, data: unknown) {
  const res = await request.fetch(`${BASE}${path}`, { method, headers: adminHeaders(token), data })
  const body = await res.json().catch(() => ({}))
  return { status: res.status(), body }
}

test.beforeAll(async ({ request }) => {
  token = await login(request, s.editor.email, s.password)
})

test('muharrir: draft yaratadi (hech qachon nashr qilinmaydi)', async ({ request }) => {
  const title = `E2E draft material ${s.marker} ${run}`
  const r = await rest(request, 'POST', '/api/articles?locale=uz&draft=true', { ...goodArticle(s, title), _status: 'draft' })
  expect(r.status, JSON.stringify(r.body).slice(0, 500)).toBe(201)
  draft = { id: r.body.doc.id, slug: r.body.doc.slug, title, path: `/uz/banklar/${r.body.doc.slug}/` }
  expect(draft.slug).toBeTruthy()
})

test('muharrir: material yaratadi, tasdiqlaydi va istisno (jurnalga yoziladi) bilan nashr qiladi', async ({ request }) => {
  const title = `E2E nashr materiali ${s.marker} ${run}`
  const created = await rest(request, 'POST', '/api/articles?locale=uz&draft=true', {
    ...goodArticle(s, title),
    workflow: 'approved',
    publishException: { enabled: true, reason: `E2E: faqat o‘zbekcha, tarjima keyin (${s.marker}).` },
  })
  expect(created.status, JSON.stringify(created.body).slice(0, 500)).toBe(201)
  const id = created.body.doc.id as number
  const published = await rest(request, 'PATCH', `/api/articles/${id}?locale=uz`, { _status: 'published' })
  expect(published.status, JSON.stringify(published.body).slice(0, 800)).toBe(200)
  const doc = published.body.doc
  expect(doc._status).toBe('published')
  pub = { id, slug: doc.slug, title, lead: doc.lead, path: `/uz/banklar/${doc.slug}/` }
  // Darvoza izi: istisno audit jurnalida (muharrir o‘qiy oladi).
  const audit = await request.get(`${BASE}/api/audit-log?where[article][equals]=${id}&where[action][equals]=publish_exception&depth=0`, { headers: adminHeaders(token) })
  expect(audit.status()).toBe(200)
  expect((await audit.json()).totalDocs, 'publish_exception audit yozuvi').toBeGreaterThan(0)
})

test('nashr qilingan: HTML, Markdown, API, ro‘yxat, RSS, sitemap, qidiruv', async ({ request }) => {
  const html = await eventually(() => get(request, pub.path), (r) => r.status() === 200)
  expect(html.status(), pub.path).toBe(200)
  expect((await html.text()).includes(pub.title), 'HTML sarlavha').toBe(true)

  const m = await md(request, pub.path)
  expect(m.status()).toBe(200)
  expect(m.headers()['content-type']).toContain('text/markdown')
  const mdText = await m.text()
  expect(mdText).toContain(pub.title)
  expect(mdText).toContain(pub.lead)

  const a = await api(request, `/api/v1/articles/${pub.id}/`)
  expect(a.status()).toBe(200)
  const data = (await a.json()).data
  expect(data.title).toBe(pub.title)
  expect(data.lead).toBe(pub.lead)

  expect((await text(request, '/uz/banklar/')).includes(pub.title), 'bo‘lim ro‘yxati').toBe(true)
  expect((await text(request, '/uz/rss.xml')).includes(pub.path), 'RSS').toBe(true)
  expect((await text(request, '/sitemaps/uz-articles.xml')).includes(pub.path), 'sitemap').toBe(true)
  expect((await text(request, `/uz/qidiruv/?q=${encodeURIComponent(s.marker)}`)).includes(pub.title), 'sayt qidiruvi').toBe(true)
  const search = await api(request, `/api/v1/search/?q=${encodeURIComponent(s.marker)}`)
  expect(search.status()).toBe(200)
  expect(JSON.stringify(await search.json()), 'API qidiruv').toContain(pub.title)
})

// Tuzatish HTML’da: V26 maqola shablonida tuzatish bloki yo‘q (faqat bylinedagi “Yangilandi”), shuning uchun HTML’dagi
// ochiq yozuv — V26 #/corrections sahifasi (/uz/tuzatishlar/): izoh va maqolaga havola. Markdown va API — maqolaning o‘zida.
test('tuzatish: HTML (tuzatishlar sahifasi), Markdown va API’da ko‘rinadi', async ({ request }) => {
  const note = `E2E tuzatish: stavka sanasi aniqlashtirildi (${s.marker}).`
  const r = await rest(request, 'PATCH', `/api/articles/${pub.id}?locale=uz`, { correctionNote: note, _status: 'published' })
  expect(r.status, JSON.stringify(r.body).slice(0, 500)).toBe(200)
  const page = await eventually(() => text(request, '/uz/tuzatishlar/'), (t) => t.includes(note))
  expect(page.includes(note), 'HTML: /uz/tuzatishlar/ da izoh').toBe(true)
  expect(page.includes(pub.path), 'HTML: /uz/tuzatishlar/ da maqola havolasi').toBe(true)
  expect((await (await md(request, pub.path)).text()).includes(note), 'Markdown').toBe(true)
  const data = (await (await api(request, `/api/v1/articles/${pub.id}/`)).json()).data
  expect(data.correction?.text, 'API correction').toContain(note)
})

test('nashrdan olish: HTML, Markdown, API 404; ro‘yxat, RSS, sitemap’dan yo‘qoladi', async ({ request }) => {
  const r = await rest(request, 'PATCH', `/api/articles/${pub.id}?locale=uz`, { _status: 'draft' })
  expect(r.status, JSON.stringify(r.body).slice(0, 500)).toBe(200)
  const html = await eventually(() => get(request, pub.path), (x) => x.status() === 404)
  expect(html.status(), 'HTML').toBe(404)
  expect((await md(request, pub.path)).status(), 'Markdown').toBe(404)
  expect((await api(request, `/api/v1/articles/${pub.id}/`)).status(), 'API').toBe(404)
  expect((await text(request, '/uz/banklar/')).includes(pub.title), 'ro‘yxat').toBe(false)
  expect((await text(request, '/uz/rss.xml')).includes(pub.path), 'RSS').toBe(false)
  expect((await text(request, '/sitemaps/uz-articles.xml')).includes(pub.path), 'sitemap').toBe(false)
})

test('draft hech qayerda yo‘q: HTML, Markdown, API ro‘yxat/detal, qidiruv, hub, Payload REST (anonim)', async ({ request }) => {
  expect((await get(request, draft.path)).status(), 'HTML').toBe(404)
  expect((await md(request, draft.path)).status(), 'Markdown').toBe(404)
  expect((await api(request, `/api/v1/articles/${draft.id}/`)).status(), 'API detal').toBe(404)
  const list = await (await api(request, '/api/v1/articles/?lang=uz&limit=100')).json()
  expect(list.data.map((x: { id: number }) => x.id), 'API ro‘yxat').not.toContain(draft.id)
  const search = JSON.stringify(await (await api(request, `/api/v1/search/?q=${encodeURIComponent(s.marker)}`)).json())
  expect(search, 'API qidiruv').not.toContain(draft.title)
  expect((await text(request, `/uz/qidiruv/?q=${encodeURIComponent(s.marker)}`)).includes(draft.title), 'sayt qidiruvi').toBe(false)
  expect((await text(request, '/uz/banklar/')).includes(draft.title), 'ro‘yxat').toBe(false)
  expect((await text(request, '/uz/rss.xml')).includes(draft.path), 'RSS').toBe(false)
  expect((await text(request, '/sitemaps/uz-articles.xml')).includes(draft.path), 'sitemap').toBe(false)
  const hub = await get(request, `/uz/search/?q=${encodeURIComponent(s.marker)}`, { Host: HUB_HOST })
  expect(hub.status(), 'hub qidiruv').toBe(200)
  expect((await hub.text()).includes(draft.title), 'hub qidiruv').toBe(false)
  const hubHome = await get(request, '/uz/', { Host: HUB_HOST })
  expect((await hubHome.text()).includes(draft.title), 'hub bosh sahifa').toBe(false)
  const anon = await request.get(`${BASE}/api/articles/${draft.id}?draft=true`)
  expect([403, 404], 'Payload REST detal (anonim)').toContain(anon.status())
  const anonList = await (await request.get(`${BASE}/api/articles?draft=true&limit=200&depth=0&where[title][contains]=${s.marker}&locale=uz`)).json()
  const docs = (anonList.docs ?? []) as Array<{ title?: string; _status?: string }>
  expect(docs.map((d) => d.title), 'Payload REST ro‘yxat (anonim)').not.toContain(draft.title)
  expect(docs.filter((d) => d._status !== 'published').length, 'Payload REST ro‘yxat (anonim): faqat nashr qilinganlar').toBe(0)
})
