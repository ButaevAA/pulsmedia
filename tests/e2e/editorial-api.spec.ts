/**
 * Nashr API’si (docs/editorial-api/API_HANDOFF.md) — qabul sinovlari 1–5 (TZ 5-bo‘lim), ishlab turgan serverga qarshi.
 * Kalitlar va servis hisobi `pnpm test:e2e:setup` da yaratiladi (gitignore’dagi vaqtinchalik holat fayli).
 * CI’da surat sharp bilan yaratiladi (API surat haqiqiyligini isbotlamaydi); lokal qabul sinovida haqiqiy foto ishlatilgan.
 */
import { readFileSync } from 'node:fs'

import { expect, test, type APIRequestContext } from '@playwright/test'
import sharp from 'sharp'

import { adminHeaders, BASE, login, parsePage, state } from './helpers'

const API = `${BASE}/api/editorial/v1`
const s = state()
const api = s.api!
const M = s.marker
const sample = JSON.parse(readFileSync('docs/editorial-api/examples/escrow-article.json', 'utf8'))

const H = (key: string | null, extra: Record<string, string> = {}) => ({
  'X-Forwarded-Proto': 'https',
  ...(key ? { Authorization: `Bearer ${key}` } : {}),
  ...extra,
})
const idem = (name: string) => ({ 'Idempotency-Key': `e2e-${M}-${name}` })

async function photo() {
  // 1200×800 “surat” (shovqinli gradient): faqat format/o‘lcham tekshiruvi uchun.
  const raw = Buffer.alloc(1200 * 800 * 3)
  for (let i = 0; i < raw.length; i++) raw[i] = (i * 7 + ((i / 3600) | 0)) % 256
  return sharp(raw, { raw: { width: 1200, height: 800, channels: 3 } }).jpeg({ quality: 80 }).toBuffer()
}

function articleBody(coverId: number, suffix: string, opts: { drop?: 'ru' } = {}) {
  const body = structuredClone(sample)
  body.cover_media_id = coverId
  body.tags = [api.topicSlug]
  body.organizations = [api.orgSlug]
  body.author_id = api.authorSlug
  for (const [l, t] of Object.entries(body.translations) as Array<[string, Record<string, string>]>) {
    t.title = `${t.title} ${M}${suffix}`
    t.slug = `${t.slug}-${M}${suffix}`
    t.meta_description = `${t.meta_description} ${M}${suffix}`.slice(0, 170)
    if (l === opts.drop) delete body.translations[l]
  }
  return body
}

async function upload(request: APIRequestContext, key: string, name: string, file: Buffer, fields: Record<string, string> = {}) {
  return request.post(`${API}/media/`, {
    headers: H(key, idem(name)),
    multipart: {
      file: { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: file },
      source_url: 'https://pulsnotes.uz/',
      credit: 'Foto: Puls',
      image_kind: 'event_photo',
      alt_uz: `Sinov surati ${M}`,
      alt_ru: `Тестовое фото ${M}`,
      alt_en: `Test photo ${M}`,
      caption_uz: 'Sinov surati. Foto: Puls.',
      caption_ru: 'Тестовое фото. Фото: Puls.',
      caption_en: 'Test photo. Photo: Puls.',
      rights: 'own',
      provenance_checked_by: 'Puls tahririyati (e2e)',
      provenance_checked_at: '2026-12-17',
      provenance_usage_basis: 'Puls o‘z surati',
      ...fields,
    },
  })
}

/** Xato javobida ichki tafsilot yo‘q: xesh, stack, SQL, server yo‘llari. */
function noLeak(text: string) {
  for (const bad of ['secretHash', 'secret_hash', '"stack"', 'node_modules', '/app/', '/home/', 'SELECT ', 'INSERT ', 'postgres://']) {
    expect(text, `javobda ${bad} yo‘q`).not.toContain(bad)
  }
}

test.describe.configure({ mode: 'serial' })

let coverId = 0
let articleId = 0
let urls: Record<string, string> = {}

test('kalit: ruxsatlar, bekor qilingan, muddati o‘tgan va boshqa muhit kalitlari', async ({ request }) => {
  const who = await request.get(`${API}/`, { headers: H(api.keys.draft) })
  expect(who.status()).toBe(200)
  expect((await who.json()).scopes).toEqual(['media:write', 'articles:read', 'articles:draft:write'])
  expect(who.headers()['cache-control']).toBe('no-store')

  const cases: Array<[string | null, number, string]> = [
    [null, 401, 'unauthorized'],
    [api.keys.revoked, 401, 'api_key_revoked'],
    [api.keys.expired, 401, 'api_key_expired'],
    [api.keys.otherEnv, 401, 'invalid_api_key'],
    [`${api.keys.draft.slice(0, -1)}${api.keys.draft.endsWith('A') ? 'B' : 'A'}`, 401, 'invalid_api_key'],
  ]
  for (const [key, status, code] of cases) {
    const r = await request.get(`${API}/`, { headers: H(key) })
    expect(r.status(), code).toBe(status)
    const text = await r.text()
    expect(JSON.parse(text).error.code).toBe(code)
    // Xato javobida kalitning maxfiy qismi yo‘q.
    if (key) expect(text).not.toContain(key.slice(-20))
    noLeak(text)
    expect(JSON.parse(text).error.request_id).toMatch(/^req_[a-f0-9]{16}$/)
  }
  const http = await request.get(`${API}/`, { headers: { Authorization: `Bearer ${api.keys.draft}`, 'X-Forwarded-Proto': 'http' } })
  expect(http.status()).toBe(403)
})

test('surat: noto‘g‘ri format rad etiladi, haqiqiy JPEG yuklanadi', async ({ request }) => {
  const gif = await upload(request, api.keys.draft, 'gif', Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'binary'))
  expect(gif.status()).toBe(422)
  const gifText = await gif.text()
  expect(JSON.parse(gifText).error.errors[0].code).toBe('invalid_file_type')
  noLeak(gifText)
  const noCredit = await upload(request, api.keys.draft, 'nocredit', await photo(), { credit: '' })
  expect(noCredit.status()).toBe(422)
  expect((await noCredit.json()).error.errors.map((e: { field: string }) => e.field)).toContain('credit')
  const noIdem = await request.post(`${API}/media/`, { headers: H(api.keys.draft), multipart: { file: { name: 'a.jpg', mimeType: 'image/jpeg', buffer: await photo() } } })
  expect(noIdem.status()).toBe(400)
  const publishKey = await upload(request, api.keys.publish, 'pubkey', await photo())
  expect(publishKey.status()).toBe(403)

  const ok = await upload(request, api.keys.draft, 'cover', await photo())
  expect(ok.status()).toBe(201)
  const m = await ok.json()
  expect(m).toMatchObject({ format: 'webp', original_format: 'jpeg', image_kind: 'event_photo', credit: 'Foto: Puls', uploaded_via: 'editorial_api' })
  expect(m.alt).toEqual({ uz: `Sinov surati ${M}`, ru: `Тестовое фото ${M}`, en: `Test photo ${M}` })
  coverId = m.media_id
  const again = await upload(request, api.keys.draft, 'cover', await photo())
  expect(again.status()).toBe(201)
  expect(again.headers()['idempotent-replayed']).toBe('true')
  expect((await again.json()).media_id).toBe(coverId)
})

test('qabul 1–2: uch tilli qoralama, takror so‘rov dublikat yaratmaydi, qoralama ochiq emas', async ({ request }) => {
  const body = articleBody(coverId, '')
  const r = await request.post(`${API}/articles/`, { headers: H(api.keys.draft, idem('article')), data: body })
  expect(r.status(), await r.text()).toBe(201)
  const a = await r.json()
  articleId = a.id
  expect(a.status).toBe('draft')
  expect(a.urls).toEqual({ uz: null, ru: null, en: null })
  expect(a.cms_edit_url).toContain(`/admin/collections/articles/${a.id}`)
  for (const l of ['uz', 'ru', 'en']) expect(a.translations[l].status).toBe('ready')

  const replay = await request.post(`${API}/articles/`, { headers: H(api.keys.draft, idem('article')), data: body })
  expect(replay.status()).toBe(201)
  expect(replay.headers()['idempotent-replayed']).toBe('true')
  expect((await replay.json()).id).toBe(articleId)
  const changed = await request.post(`${API}/articles/`, { headers: H(api.keys.draft, idem('article')), data: { ...body, event_date: '2026-12-15' } })
  expect(changed.status()).toBe(409)
  expect((await changed.json()).error.code).toBe('idempotency_key_reused')
  const dupe = await request.post(`${API}/articles/`, { headers: H(api.keys.draft, idem('article-dupe')), data: body })
  expect(dupe.status()).toBe(409)
  const dj = await dupe.json()
  expect(dj.error.code).toBe('slug_conflict')
  expect(dj.error.errors.map((e: { locale: string }) => e.locale).sort()).toEqual(['en', 'ru', 'uz'])

  // Qoralama: ochiq URL, sitemap, RSS, qidiruv va public API’da yo‘q.
  expect((await request.get(`${BASE}/uz/banklar/${body.translations.uz.slug}/`)).status()).toBe(404)
  const slug = body.translations.uz.slug as string
  for (const u of ['/sitemaps/uz-articles.xml', '/uz/rss.xml', `/api/v1/search/?q=${encodeURIComponent('eskrou')}&lang=uz`, '/api/v1/articles/?lang=uz', '/uz/banklar/']) {
    const text = await (await request.get(`${BASE}${u}`)).text()
    expect(text, u).not.toContain(slug)
    expect(text, u).not.toContain(`${M}`.concat(' ') === '' ? '' : body.translations.uz.title)
  }
})

test('qabul 2: bitta tarjima yoki foto krediti bo‘lmasa nashr rad etiladi', async ({ request }) => {
  const noRu = await request.post(`${API}/articles/`, { headers: H(api.keys.draft, idem('article-noru')), data: articleBody(coverId, '-noru', { drop: 'ru' }) })
  expect(noRu.status()).toBe(201)
  const id = (await noRu.json()).id
  const pub = await request.post(`${API}/articles/${id}/publish/`, { headers: H(api.keys.publish, idem('publish-noru')) })
  expect(pub.status()).toBe(422)
  const pj = await pub.json()
  expect(pj.error.code).toBe('publish_requirements_not_met')
  expect(pj.error.errors).toContainEqual(expect.objectContaining({ field: 'translations.ru.title', locale: 'ru' }))
  const slug = articleBody(coverId, '-noru').translations.uz.slug
  expect((await request.get(`${BASE}/uz/banklar/${slug}/`)).status()).toBe(404)
  expect((await request.get(`${BASE}/en/banks/${articleBody(coverId, '-noru').translations.en.slug}/`)).status()).toBe(404)

  // Kredit va kelib chiqish yozuvi bo‘lmagan surat (masalan, CMS’dagi eski rasm) bilan nashr rad etiladi.
  const editorToken = await login(request, s.editor.email, s.password)
  const bare = await request.post(`${BASE}/api/media/`, {
    headers: { Origin: BASE, Authorization: `JWT ${editorToken}` },
    multipart: { file: { name: `bare-${M}.jpg`, mimeType: 'image/jpeg', buffer: await photo() }, _payload: JSON.stringify({ alt: `Kreditsiz ${M}` }) },
  })
  expect(bare.status(), await bare.text()).toBe(201)
  const bareId = (await bare.json()).doc.id
  const patch = await request.patch(`${API}/articles/${id}/`, { headers: H(api.keys.draft), data: { cover_media_id: bareId, translations: { ru: articleBody(coverId, '-noru').translations.ru } } })
  expect(patch.status(), await patch.text()).toBe(200)
  const pub2 = await request.post(`${API}/articles/${id}/publish/`, { headers: H(api.keys.publish, idem('publish-noru-2')) })
  expect(pub2.status()).toBe(422)
  const fields = (await pub2.json()).error.errors.map((e: { field: string }) => e.field)
  expect(fields).toEqual(expect.arrayContaining(['cover.credit', 'cover.source_url', 'cover.image_kind']))
  expect((await request.get(`${BASE}/ru/banki/${articleBody(coverId, '-noru').translations.ru.slug}/`)).status()).toBe(404)
})

test('qabul 3: qoralama kaliti nashr qila olmaydi, nashr kaliti tahrirlay olmaydi', async ({ request }) => {
  const pub = await request.post(`${API}/articles/${articleId}/publish/`, { headers: H(api.keys.draft, idem('publish-with-draft-key')) })
  expect(pub.status()).toBe(403)
  expect((await pub.json()).error.code).toBe('insufficient_scope')
  const edit = await request.patch(`${API}/articles/${articleId}/`, { headers: H(api.keys.publish), data: { event_date: '2026-12-15' } })
  expect(edit.status()).toBe(403)
  // CMS’da (servis hisobi emas) yaratilgan maqola API uchun ko‘rinmaydi va o‘zgarmaydi.
  const listed = (await (await request.get(`${BASE}/api/v1/articles/?limit=20`)).json()).data as Array<{ id: number }>
  const foreign = listed.find((a) => a.id !== articleId)
  expect(foreign, 'CMS maqolasi bor').toBeTruthy()
  expect((await request.get(`${API}/articles/${foreign!.id}/`, { headers: H(api.keys.draft) })).status()).toBe(404)
  const foreignEdit = await request.patch(`${API}/articles/${foreign!.id}/`, { headers: H(api.keys.draft), data: { event_date: '2026-12-15' } })
  expect(foreignEdit.status()).toBe(404)
  noLeak(await foreignEdit.text())
})

test('qabul 4: nashr huquqi bilan uch til birga e’lon qilinadi, sahifalar loginsiz ochiladi', async ({ request }) => {
  const r = await request.post(`${API}/articles/${articleId}/publish/`, { headers: H(api.keys.publish, idem('publish')) })
  const j = await r.json()
  expect(r.status(), JSON.stringify(j).slice(0, 1500)).toBe(200)
  expect(j.status).toBe('published')
  expect(j.pages_verified).toBe(true)
  expect(Date.parse(j.published_at)).toBeGreaterThan(Date.now() - 10 * 60_000)
  urls = j.urls
  const images = new Set<string>()
  for (const [l, url] of Object.entries(urls)) {
    const res = await request.get(new URL(url).pathname.replace(/^/, BASE), { headers: { cookie: '' } })
    expect(res.status(), url).toBe(200)
    const html = await res.text()
    const p = parsePage(html)
    expect(p.lang).toBe(l)
    expect(p.canonical).toBe(url)
    expect(p.alternates.map((a) => a.lang).sort()).toEqual(['en', 'ru', 'uz', 'x-default'])
    const graph = p.ld.flatMap((x) => JSON.parse(x)['@graph'] ?? [JSON.parse(x)])
    const news = graph.find((n: { '@type': string }) => n['@type'] === 'NewsArticle')
    expect(news.inLanguage).toBe(l)
    expect(news.keywords).toBe(sample.translations[l].keywords.join(', '))
    expect(html).toContain(`<title>${sample.translations[l].seo_title}`.replace(/’/g, '’'))
    const img = html.match(/<figure class="v6-photo[\s\S]*?<img[^>]*>/)?.[0] ?? ''
    expect(img).toContain(`alt="${{ uz: 'Sinov surati', ru: 'Тестовое фото', en: 'Test photo' }[l]} ${M}"`)
    images.add(decodeURIComponent(img).match(/api-[a-f0-9]{16}/)?.[0] ?? '')
  }
  expect(images.size).toBe(1)
  expect([...images][0]).toMatch(/^api-/)
})

test('qabul 3 (davomi): e’lon qilingan material API orqali o‘zgarmaydi va o‘chmaydi', async ({ request }) => {
  const edit = await request.patch(`${API}/articles/${articleId}/`, { headers: H(api.keys.draft), data: { event_date: '2026-12-15' } })
  expect(edit.status()).toBe(403)
  expect((await edit.json()).error.code).toBe('article_not_editable')
  const del = await request.delete(`${API}/articles/${articleId}/`, { headers: H(api.keys.publish) })
  expect(del.status()).toBe(405)
  // Payload REST: API kaliti CMS sessiyasi emas — tahrir va o‘chirish yopiq.
  const rest = await request.delete(`${BASE}/api/articles/${articleId}/`, { headers: { ...adminHeaders(), Authorization: `Bearer ${api.keys.publish}` } })
  expect(rest.status()).toBe(403)
  const again = await request.post(`${API}/articles/${articleId}/publish/`, { headers: H(api.keys.publish, idem('publish-again')) })
  expect(again.status()).toBe(409)
  expect((await again.json()).error.code).toBe('already_published')
  const replay = await request.post(`${API}/articles/${articleId}/publish/`, { headers: H(api.keys.publish, idem('publish')) })
  expect(replay.status()).toBe(200)
  expect(replay.headers()['idempotent-replayed']).toBe('true')
  const get = await request.get(`${API}/articles/${articleId}/?check_pages=1`, { headers: H(api.keys.publish) })
  const g = await get.json()
  expect(g.status).toBe('published')
  expect(Object.values(g.pages).every((x) => (x as { ok: boolean }).ok)).toBe(true)
})

test('servis hisobi CMS’ga parol bilan kira olmaydi; audit jurnalida so‘rovlar bor', async ({ request }) => {
  const r = await request.post(`${BASE}/api/users/login/`, { headers: adminHeaders(), data: { email: api.serviceUser.email, password: s.password } })
  expect(r.status()).not.toBe(200)
  const token = await login(request, s.editor.email, s.password)
  const log = await request.get(`${BASE}/api/editorial-api-log/?where[serviceUser][equals]=${api.serviceUser.id}&limit=100&depth=0`, { headers: adminHeaders(token) })
  expect(log.status()).toBe(200)
  const docs = (await log.json()).docs as Array<{ action: string; status: number; requestId: string; article?: number }>
  expect(docs.some((d) => d.action === 'article.publish' && d.status === 200 && d.article === articleId && /^req_/.test(d.requestId))).toBe(true)
  expect(docs.some((d) => d.action === 'article.publish' && d.status === 403)).toBe(true)
  // Bekor qilingan / muddati o‘tgan kalit urinishlari ham servis hisobi bilan yoziladi.
  expect(docs.some((d) => (d as { outcome?: string }).outcome === 'api_key_revoked')).toBe(true)
  expect(docs.some((d) => (d as { outcome?: string }).outcome === 'api_key_expired')).toBe(true)
  // Jurnal yozib bo‘lmaydi.
  expect((await request.post(`${BASE}/api/editorial-api-log/`, { headers: adminHeaders(token), data: { action: 'whoami' } })).status()).toBe(403)
})
