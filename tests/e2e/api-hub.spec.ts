import { readFileSync } from 'node:fs'
import { join } from 'node:path'
/**
 * AC-07/08/09 smoke (unit testlar ustidan): Markdown muzokarasi va 304; Public API 400/404/405/429 shakllari;
 * Knowledge Hub hosti: menyu, til, qidiruv, asosiy saytga redirect (bitta portda origin yo‘qoladi — faqat yo‘l tekshiriladi).
 */
import { expect, test } from '@playwright/test'

import { BASE, HUB, HUB_HOST, pathOf } from './helpers'

/** Fixture’dagi barqaror maqola (V26). */
const ARTICLE = '/uz/banklar/banklar-kiberxavfsizligi-talablari-loyihasi/'
/** Har test o‘z kvota kalitida (X-Forwarded-For), bir-biriga xalaqit bermasin. */
const ip = (n: number) => ({ 'X-Forwarded-For': `10.99.${n}.${Date.now() % 250}` })

test('Markdown muzokarasi: Accept text/markdown → 200 Markdown, ETag → 304; Vary: Accept (Markdown ilovada, HTML reverse proxy’da)', async ({ request }) => {
  const html = await request.get(`${BASE}${ARTICLE}`)
  expect(html.status()).toBe(200)
  expect(html.headers()['content-type']).toContain('text/html')
  // Next 16.5 sahifa javobidagi Vary’ni o‘zi qayta yozadi (build/templates/app-page-runtime.js), shuning uchun
  // HTML’dagi `Vary: Accept` reverse proxy qatlamida qo‘yiladi (deploy/Caddyfile `@article`, DEPLOY.md). Shu qoida
  // borligini tekshiramiz; ilovaning o‘zi esa Markdown javobida Vary: Accept beradi (pastda).
  const caddy = readFileSync(join(process.cwd(), 'deploy/Caddyfile'), 'utf8')
  expect(caddy, 'Caddyfile: maqola URL’lariga Vary: Accept').toMatch(/header @article \+Vary "Accept"/)
  const md = await request.get(`${BASE}${ARTICLE}`, { headers: { Accept: 'text/markdown' } })
  expect(md.status()).toBe(200)
  expect(md.headers()['content-type']).toContain('text/markdown')
  expect(md.headers()['vary'] ?? '').toMatch(/(^|,\s*)Accept(,|$)/)
  const body = await md.text()
  expect(body.startsWith('<!DOCTYPE')).toBe(false)
  expect(body).toMatch(/^# |\n# /)
  const etag = md.headers()['etag']
  expect(etag).toBeTruthy()
  const again = await request.get(`${BASE}${ARTICLE}`, { headers: { Accept: 'text/markdown', 'If-None-Match': etag! } })
  expect(again.status()).toBe(304)
  // Brauzerga o‘xshash Accept — HTML.
  const browser = await request.get(`${BASE}${ARTICLE}`, { headers: { Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' } })
  expect(browser.headers()['content-type']).toContain('text/html')
  // Ichki marshrutga to‘g‘ridan-to‘g‘ri kirish — 404.
  expect((await request.get(`${BASE}/_md${ARTICLE}`)).status()).toBe(404)
})

const errorShape = (body: any, code: string) => {
  expect(body?.error?.code).toBe(code)
  expect(typeof body?.error?.message).toBe('string')
}

test('Public API: 400 / 404 / 405 shakllari', async ({ request }) => {
  const bad = await request.get(`${BASE}/api/v1/articles/?nope=1`, { headers: ip(1) })
  expect(bad.status()).toBe(400)
  errorShape(await bad.json(), 'bad_request')
  const badLimit = await request.get(`${BASE}/api/v1/articles/?limit=1000`, { headers: ip(1) })
  expect(badLimit.status()).toBe(400)
  const nf = await request.get(`${BASE}/api/v1/articles/99999999/`, { headers: ip(1) })
  expect(nf.status()).toBe(404)
  errorShape(await nf.json(), 'not_found')
  const post = await request.post(`${BASE}/api/v1/articles/`, { headers: ip(1), data: {} })
  expect(post.status()).toBe(405)
  expect(post.headers()['allow'] ?? '').toContain('GET')
  errorShape(await post.json(), 'method_not_allowed')
})

test('Public API: kvota oshsa 429 (Retry-After, rate_limited)', async ({ request }) => {
  const index = await (await request.get(`${BASE}/api/v1/`, { headers: ip(2) })).json()
  const limit = Number(index?.data?.rate_limit?.requests ?? 120)
  const headers = ip(3)
  let last = null as Awaited<ReturnType<typeof request.get>> | null
  for (let i = 0; i <= limit; i++) last = await request.get(`${BASE}/api/v1/`, { headers })
  expect(last!.status()).toBe(429)
  expect(Number(last!.headers()['retry-after'])).toBeGreaterThan(0)
  errorShape(await last!.json(), 'rate_limited')
})

test('Hub (API): bosh sahifa, bo‘lim, qidiruv, til; asosiy saytga redirect (yo‘l)', async ({ request }) => {
  const h = { Host: HUB_HOST }
  for (const path of ['/uz/', '/ru/', '/en/', '/uz/banks/', '/en/datasets/', '/uz/regulations/']) {
    const res = await request.get(`${BASE}${path}`, { headers: h, maxRedirects: 0 })
    expect(res.status(), path).toBe(200)
    expect(await res.text(), path).toMatch(new RegExp(`<html lang="${path.slice(1, 3)}"`))
  }
  const search = await request.get(`${BASE}/uz/search/?q=bank`, { headers: h })
  expect(search.status()).toBe(200)
  const root = await request.get(`${BASE}/`, { headers: h, maxRedirects: 0 })
  expect(root.status()).toBe(302)
  expect(pathOf(root.headers()['location']!)).toBe('/uz/')
  const org = await request.get(`${BASE}/uz/banks/bank-a/`, { headers: h, maxRedirects: 0 })
  expect(org.status()).toBe(301)
  expect(pathOf(org.headers()['location']!)).toBe('/uz/tashkilot/bank-a/')
  const other = await request.get(`${BASE}/uz/premium/`, { headers: h, maxRedirects: 0 })
  expect(other.status()).toBe(301)
  expect(pathOf(other.headers()['location']!)).toBe('/uz/premium/')
  expect((await request.get(`${BASE}/_hub/uz/`, { maxRedirects: 0 })).status(), '/_hub/ to‘g‘ridan-to‘g‘ri').toBe(404)
})

test('Hub (brauzer): menyu bo‘yicha o‘tish, til almashtirish, qidiruv', async ({ page }) => {
  await page.goto(`${HUB}/uz/`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'uz')
  const nav = page.locator('nav.v5-nav')
  await nav.locator('a[data-nav="datasets"]').click()
  await expect(page).toHaveURL(/\/uz\/datasets\/$/)
  await expect(page.locator('h1')).toHaveCount(1)
  await page.locator('details.p26-lang summary').first().click()
  await page.locator('details.p26-lang a[hreflang="en"]').first().click()
  await expect(page).toHaveURL(/\/en\/datasets\/$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.goto(`${HUB}/uz/search/?q=bank`)
  await expect(page.locator('h1')).toHaveCount(1)
})
