/**
 * AC-01, AC-12: admin kirish sahifasi; muallif nashr qila olmaydi (darvoza); anonim REST ichki kolleksiyalarni
 * ko‘rmaydi; anonim maqola/dayjest so‘rovlarida draftlar va ichki tahririy maydonlar (baho, istisno sababi, QA) yo‘q.
 */
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

import { adminHeaders, BASE, goodArticle, login, state } from './helpers'

const s = state()
const run = Date.now().toString(36)

test('admin kirish sahifasi ochiladi', async ({ page }) => {
  const res = await page.goto('/admin/login')
  expect(res?.status()).toBe(200)
  await expect(page.locator('input[type="email"], input[name="email"]').first()).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('input[type="password"]').first()).toBeVisible()
})

test('muallif o‘z draftini yaratadi, lekin nashr qila olmaydi', async ({ request }) => {
  const token = await login(request, s.author.email, s.password)
  const title = `E2E muallif drafti ${s.marker} ${run}`
  const created = await request.post(`${BASE}/api/articles?locale=uz&draft=true`, { headers: adminHeaders(token), data: { ...goodArticle(s, title), _status: 'draft' } })
  expect(created.status(), await created.text()).toBe(201)
  const id = (await created.json()).doc.id as number
  const publish = await request.patch(`${BASE}/api/articles/${id}?locale=uz`, { headers: adminHeaders(token), data: { _status: 'published' } })
  expect(publish.status(), 'muallif nashr urinishi rad etilishi kerak').toBeGreaterThanOrEqual(400)
  expect(publish.status()).toBeLessThan(500)
  const editorToken = await login(request, s.editor.email, s.password)
  const doc = await (await request.get(`${BASE}/api/articles/${id}?locale=uz&depth=0`, { headers: adminHeaders(editorToken) })).json()
  expect(doc._status, 'material draft bo‘lib qoladi').toBe('draft')
  const anon = await request.get(`${BASE}/api/articles/${id}`)
  expect([403, 404]).toContain(anon.status())
})

const INTERNAL = ['users', 'audit-log', 'seo-geo-audits', 'analytics-daily', 'crawl-imports', 'benchmark-prompts', 'benchmark-runs', 'benchmark-responses', 'payload-jobs', 'sources', 'dataset-versions', 'observations']
for (const c of INTERNAL) {
  test(`anonim REST: /api/${c}/ — hujjat yo‘q yoki 403`, async ({ request }) => {
    const res = await request.get(`${BASE}/api/${c}/?limit=5&depth=0`)
    const body = await res.json().catch(() => ({}))
    expect(res.status() === 403 || (res.status() === 200 && Array.isArray(body.docs) && body.docs.length === 0), `${c}: ${res.status()} ${JSON.stringify(body).slice(0, 200)}`).toBe(true)
  })
}

test('anonim REST: /api/users/me — foydalanuvchi yo‘q', async ({ request }) => {
  const res = await request.get(`${BASE}/api/users/me`)
  const body = await res.json().catch(() => ({}))
  expect(body.user ?? null).toBeNull()
})

/** Anonim javobda bo‘lmasligi kerak bo‘lgan ichki maydonlar (sizib chiqish = topilma; kolleksiyada maydon ruxsati tuzatiladi). */
const PRIVATE_FIELDS: Record<string, string[]> = {
  articles: ['editorialReview', 'readiness', 'publishException', 'entitySuggestions', 'createdBy', 'approvedBy'],
  digests: ['publishException', 'readiness'],
}
for (const [c, fields] of Object.entries(PRIVATE_FIELDS)) {
  test(`anonim REST: /api/${c} — draft yo‘q, ichki maydonlar yo‘q`, async ({ request }) => {
    for (const q of ['?limit=200&depth=1', '?limit=200&depth=0&draft=true', '?limit=200&depth=0&locale=all']) {
      const res = await request.get(`${BASE}/api/${c}${q}`)
      expect(res.status()).toBe(200)
      const docs = (await res.json()).docs as Array<Record<string, unknown>>
      expect(docs.length, `${c}${q}: namunalar bor`).toBeGreaterThan(0)
      const drafts = docs.filter((d) => d._status !== 'published').map((d) => d.id)
      expect(drafts, `${c}${q}: draftlar`).toEqual([])
      // Bo‘sh massiv/obyekt — ma’lumot emas (Payload locale=all da yopiq lokalizatsiyalangan massivni [] qaytaradi).
      const filled = (v: unknown) => v !== undefined && v !== null && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v as object).length)
      const leaks = [...new Set(docs.flatMap((d) => fields.filter((f) => filled(d[f]))))]
      expect(leaks, `${c}${q}: ichki maydonlar sizib chiqdi`).toEqual([])
      const emails = JSON.stringify(docs).match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []
      expect(emails.filter((e) => /example\.test$|@puls/.test(e) || e.includes(s.marker)), `${c}${q}: foydalanuvchi emaillari`).toEqual([])
    }
  })
}

test('anonim GraphQL: maqolada ichki maydonlar yo‘q', async ({ request }) => {
  const res = await request.post(`${BASE}/api/graphql`, {
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    data: { query: '{ Articles(limit: 5, draft: true) { docs { id _status publishException { reason } editorialReview { notes } } } }' },
  })
  const body = await res.json().catch(() => ({}))
  const docs = (body?.data?.Articles?.docs ?? []) as Array<Record<string, any>>
  expect(docs.filter((d) => d._status !== 'published')).toEqual([])
  expect(docs.filter((d) => d.publishException?.reason || d.editorialReview?.notes).map((d) => d.id), 'GraphQL: istisno sababi / baho izohi').toEqual([])
})

// ── Admin “Statistika” (maqolalar statistikasi): faqat muharrir va admin ──
async function adminPage(page: Page, request: APIRequestContext, email: string) {
  const token = await login(request, email, s.password)
  await page.context().addCookies([{ name: 'payload-token', value: token, url: BASE }])
  return token
}

test('statistika: muharrir /admin/statistika ni ochadi va “Statistika” sarlavhasini ko‘radi', async ({ page, request }) => {
  await adminPage(page, request, s.editor.email)
  const res = await page.goto('/admin/statistika')
  expect(res?.status()).toBe(200)
  await expect(page.getByRole('heading', { level: 1, name: 'Statistika' })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText('Ruxsat yo‘q')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 2, name: /^Maqolalar/ })).toBeVisible()
  await expect(page.getByText('Raqamlar quyi chegara: DNT/GPC, bloklovchilar va botlar sanalmaydi.')).toBeVisible()
})

test('statistika: muallif “Ruxsat yo‘q” ko‘radi, ma’lumot chiqmaydi', async ({ page, request }) => {
  await adminPage(page, request, s.author.email)
  const res = await page.goto('/admin/statistika')
  expect(res?.status()).toBe(200)
  await expect(page.getByRole('heading', { level: 1, name: 'Statistika' })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole('alert').filter({ hasText: 'Ruxsat yo‘q' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: /^Maqolalar/ })).toHaveCount(0)
  await expect(page.locator('#nav-statistika')).toHaveCount(0)
})

test('statistika CSV: muallif va anonim uchun 403, muharrir uchun CSV', async ({ request }) => {
  const url = `${BASE}/api/analytics-daily/article-stats/?from=2026-12-01&to=2026-12-13`
  const authorToken = await login(request, s.author.email, s.password)
  expect((await request.get(url, { headers: adminHeaders(authorToken) })).status()).toBe(403)
  expect((await request.get(url)).status()).toBe(403)
  const editorToken = await login(request, s.editor.email, s.password)
  const ok = await request.get(url, { headers: adminHeaders(editorToken) })
  expect(ok.status()).toBe(200)
  expect(ok.headers()['content-type']).toContain('text/csv')
  expect((await ok.text()).replace(/^﻿/, '').split('\r\n')[0]).toMatch(/^articleId,title,section,/)
})
