/**
 * Ishlash tekshiruvi (PLAN.md 12.3 PR 14): Playwright chromium, mobil 390 va desktop 1280.
 * Sahifalar: bosh sahifa, maqola, bo‘lim ro‘yxati, Puls Data sahifasi, tashkilot, hub bosh sahifasi.
 * Har sahifa: bitta isitish yuklashi, keyin 3 ta o‘lchov (har biri yangi kontekst — brauzer keshi bo‘sh, server “issiq”):
 * TTFB, DOMContentLoaded, load — mediana; uzatilgan baytlar (Playwright request.sizes(): tana + sarlavhalar) (JS/CSS/rasm/shrift), so‘rovlar soni, eng katta rasm — 3-yuklashdan.
 * Natija — Markdown jadval (stdout). Ishga tushirish: CHECK_BASE_URL=http://localhost:3000 pnpm check:perf
 */
import http from 'node:http'

import { chromium } from '@playwright/test'

/** HTML hajmi: Chromium ISR (kesh) javoblarida hujjat tanasi hajmini bermaydi, shuning uchun alohida so‘rov:
 * siqilgan (Accept-Encoding: br, gzip — uzatilgan) va ochilgan bayt. `*.localhost` Node’da ochilmaydi — Host sarlavhasi bilan. */
function htmlSize(url) {
  const u = new URL(url)
  const host = u.host
  if (u.hostname.endsWith('.localhost')) u.hostname = '127.0.0.1'
  const one = (enc) =>
    new Promise((resolve, reject) => {
      const req = http.request(u, { headers: { Host: host, 'Accept-Encoding': enc } }, (res) => {
        let n = 0
        res.on('data', (c) => (n += c.length))
        res.on('end', () => resolve(n))
      })
      req.on('error', reject)
      req.end()
    })
  return Promise.all([one('br, gzip'), one('identity')]).then(([wire, raw]) => ({ wire, raw }))
}

const BASE = (process.env.CHECK_BASE_URL || process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')
const HUB = (process.env.NEXT_PUBLIC_HUB_URL || `http://agents.${new URL(BASE).host}`).replace(/\/$/, '')
const ARTICLE = process.env.CHECK_ARTICLE_PATH || '/uz/banklar/banklar-kiberxavfsizligi-talablari-loyihasi/'
const BIG_IMAGE = 500 * 1024

const first = async (path, pick) => {
  const r = await fetch(`${BASE}${path}`, { headers: { 'X-Forwarded-For': '10.77.0.1' } })
  const j = await r.json()
  return pick(j.data ?? [])
}
const dataset = await first('/api/v1/datasets/', (d) => d[0]?.slug)
const entity = await first('/api/v1/entities/?limit=20', (d) => (d.find((x) => x.type === 'bank') ?? d[0])?.slug)

const pages = [
  ['Bosh sahifa', `${BASE}/uz/`],
  ['Maqola', `${BASE}${ARTICLE}`],
  ['Bo‘lim ro‘yxati', `${BASE}/uz/banklar/`],
  ['Puls Data', `${BASE}/uz/data/${dataset ?? ''}${dataset ? '/' : ''}`],
  ['Tashkilot', `${BASE}/uz/tashkilot/${entity}/`],
  ['Hub bosh sahifa', `${HUB}/uz/`],
]
const viewports = [
  ['mobil 390', { width: 390, height: 844 }, true],
  ['desktop 1280', { width: 1280, height: 800 }, false],
]

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const kb = (n) => (n / 1024).toFixed(1)
/** Playwright resourceType bo‘yicha (uzatilgan bayt = tana + sarlavhalar, siqilgan holatda). */
const kind = (e) => ({ script: 'js', stylesheet: 'css', image: 'img', font: 'font' })[e.type] ?? 'other'

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] })
const rows = []
const warnings = []
for (const [vpName, viewport, mobile] of viewports) {
  for (const [name, url] of pages) {
    const runs = []
    for (let i = 0; i < 4; i++) {
      const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 3 : 1 })
      const page = await ctx.newPage()
      let status = 0
      let requests = 0
      const finished = []
      page.on('request', () => requests++)
      page.on('requestfinished', (req) => finished.push(req.sizes().then((z) => ({ name: req.url(), type: req.resourceType(), bytes: z.responseBodySize + z.responseHeadersSize })).catch(() => null)))
      const res = await page.goto(url, { waitUntil: 'load', timeout: 60_000 })
      status = res?.status() ?? 0
      await page.waitForTimeout(300)
      const t = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0]
        return { ttfb: nav.responseStart - nav.startTime, dcl: nav.domContentLoadedEventEnd - nav.startTime, load: nav.loadEventEnd - nav.startTime }
      })
      const res2 = (await Promise.all(finished)).filter(Boolean)
      const m = { ...t, docBytes: res2.filter((e) => e.type === 'document').reduce((a, e) => a + e.bytes, 0), res: res2.filter((e) => e.type !== 'document') }
      await ctx.close()
      if (i > 0) runs.push({ ...m, status, requests })
    }
    const last = runs[runs.length - 1]
    const bytes = { js: 0, css: 0, img: 0, font: 0, other: 0 }
    for (const e of last.res) bytes[kind(e)] += e.bytes
    const imgs = last.res.filter((e) => kind(e) === 'img').sort((a, b) => b.bytes - a.bytes)
    const big = imgs[0]
    for (const e of imgs) if (e.bytes > BIG_IMAGE) warnings.push(`${vpName} · ${name}: rasm ${kb(e.bytes)} KB — ${e.name}`)
    const doc = await htmlSize(url)
    const total = doc.wire + Object.values(bytes).reduce((a, b) => a + b, 0)
    rows.push({
      vp: vpName,
      name,
      status: last.status,
      ttfb: median(runs.map((r) => r.ttfb)),
      dcl: median(runs.map((r) => r.dcl)),
      load: median(runs.map((r) => r.load)),
      html: doc.wire,
      htmlRaw: doc.raw,
      ...bytes,
      total,
      requests: last.requests,
      big: big ? `${kb(big.bytes)} KB ${big.name.replace(BASE, '').replace(HUB, '').slice(0, 60)}` : '—',
    })
  }
}
await browser.close()

const ms = (n) => `${Math.round(n)}`
console.log(`# Ishlash tekshiruvi\n\nServer: ${BASE} (hub ${HUB}) · ${new Date().toISOString()} · chromium, 3 yuklash medianasi (isitishdan keyin), kesh bo‘sh kontekst\n`)
console.log('| Ekran | Sahifa | Status | TTFB ms | DCL ms | load ms | HTML KB (siqilgan / ochiq) | JS KB | CSS KB | Rasm KB | Shrift KB | Jami KB | So‘rovlar | Eng katta rasm |')
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
for (const r of rows) console.log(`| ${r.vp} | ${r.name} | ${r.status} | ${ms(r.ttfb)} | ${ms(r.dcl)} | ${ms(r.load)} | ${kb(r.html)} / ${kb(r.htmlRaw)} | ${kb(r.js)} | ${kb(r.css)} | ${kb(r.img)} | ${kb(r.font)} | ${kb(r.total)} | ${r.requests} | ${r.big} |`)
console.log(`\nSahifalar: ${pages.map(([n, u]) => `${n} = ${u.replace(BASE, '')}`).join('; ')}`)
console.log(`\n## Ogohlantirishlar (rasm > ${BIG_IMAGE / 1024} KB)\n\n${warnings.length ? warnings.map((w) => `- ${w}`).join('\n') : '_yo‘q_'}`)
