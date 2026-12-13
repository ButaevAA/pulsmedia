/**
 * puls. uslubidagi muqova (1600×900 PNG): oq fon, Georgia, #0274B6 urg‘u, #D8D8D8 chiziqlar.
 * Matn tilsiz (bitta rasm uch tilda ishlatiladi): asosiy raqam + oddiy motiv + puls. belgisi.
 *
 *   node scripts/make-cover.mjs content/articles/<kalit>
 * meta.json → "coverArt": { "figure": "14%", "motif": "bars" | "line" | "dots" | "units" | "none", "series": [3, 5, 4, 8] }
 *   "units": [{ "n": 4, "style": "fill" }, { "n": 1, "style": "outline" }] — sanoqli birliklar (motif "units").
 * Natija: content/articles/<kalit>/cover.png (meta.json’dagi "cover.file" shu faylni ko‘rsatadi).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { chromium } from '@playwright/test'

const dir = process.argv[2]
if (!dir) throw new Error('Material papkasini bering: node scripts/make-cover.mjs content/articles/<kalit>')
const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'))
const art = meta.coverArt ?? {}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const series = Array.isArray(art.series) && art.series.length ? art.series.map(Number) : [3, 4, 3.5, 5, 4.5, 6, 7]
const max = Math.max(...series)
const min = Math.min(...series)

function motif() {
  const W = 620, H = 420
  if (art.motif === 'none') return ''
  if (art.motif === 'line') {
    const pad = 24
    const y = (v) => pad + ((max - v) / (max - min || 1)) * (H - 2 * pad)
    const pts = series.map((v, i) => `${pad + (i / (series.length - 1)) * (W - 2 * pad)},${y(v)}`).join(' ')
    const last = pts.split(' ').at(-1).split(',')
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${[0, 1 / 3, 2 / 3, 1].map((f) => `<line x1="0" x2="${W}" y1="${pad + f * (H - 2 * pad)}" y2="${pad + f * (H - 2 * pad)}" stroke="#D8D8D8" stroke-width="2"/>`).join('')}<polyline points="${pts}" fill="none" stroke="#0274B6" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${last[0]}" cy="${last[1]}" r="14" fill="#0274B6"/></svg>`
  }
  if (art.motif === 'units') {
    // Sanoqli birliklar: [{ "n": 4, "style": "fill" }, { "n": 1, "style": "outline" }] — fill (#0274B6), outline, muted (#D8D8D8).
    const items = (art.units ?? []).flatMap((u) => Array.from({ length: Math.max(0, Number(u.n) || 0) }, () => u.style ?? 'fill'))
    const n = items.length || 1
    const cols = Math.min(n, n <= 6 ? n : Math.ceil(Math.sqrt(n * 1.5)))
    const rows = Math.ceil(n / cols)
    const gap = 24
    const size = Math.min((W - gap * (cols - 1)) / cols, (H - gap * (rows - 1)) / rows, 150)
    const x0 = W - cols * size - (cols - 1) * gap
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${items
      .map((st, i) => {
        const x = x0 + (i % cols) * (size + gap), y = Math.floor(i / cols) * (size + gap) + (H - rows * size - (rows - 1) * gap) / 2
        return st === 'outline'
          ? `<rect x="${x + 4}" y="${y + 4}" width="${size - 8}" height="${size - 8}" fill="none" stroke="#0274B6" stroke-width="8"/>`
          : `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${st === 'muted' ? '#D8D8D8' : '#0274B6'}"/>`
      })
      .join('')}</svg>`
  }
  if (art.motif === 'dots') {
    const cols = 10, rows = 6, r = 16, gx = W / cols, gy = H / rows
    const on = Math.round(((series.at(-1) ?? 6) / max) * cols * rows * 0.6)
    let out = ''
    for (let i = 0; i < cols * rows; i++) out += `<circle cx="${(i % cols) * gx + gx / 2}" cy="${Math.floor(i / cols) * gy + gy / 2}" r="${r}" fill="${i < on ? '#0274B6' : '#D8D8D8'}"/>`
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out}</svg>`
  }
  const bw = W / series.length
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><line x1="0" x2="${W}" y1="${H - 1}" y2="${H - 1}" stroke="#111" stroke-width="3"/>${series
    .map((v, i) => {
      const h = (v / max) * (H - 30)
      return `<rect x="${i * bw + bw * 0.18}" y="${H - h}" width="${bw * 0.64}" height="${h}" fill="${i === series.length - 1 ? '#0274B6' : '#D8D8D8'}"/>`
    })
    .join('')}</svg>`
}

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1600px;height:900px;background:#FFFFFF;color:#111111;font-family:Georgia,'Times New Roman',serif;position:relative;overflow:hidden}
.top{position:absolute;left:96px;right:96px;top:84px;border-top:6px solid #111111}
.logo{position:absolute;left:96px;bottom:84px;font-size:92px;font-weight:700;letter-spacing:-4px;line-height:1}
.url{position:absolute;right:96px;bottom:96px;font-family:Arial,Helvetica,sans-serif;font-size:30px;color:#111111;letter-spacing:.5px}
.bottom{position:absolute;left:96px;right:96px;bottom:220px;border-top:2px solid #D8D8D8}
.fig{position:absolute;left:90px;top:170px;font-size:${art.figure && String(art.figure).length > 6 ? 170 : 250}px;line-height:1;font-weight:400;letter-spacing:-6px;color:#111111}
.fig b{color:#0274B6;font-weight:400}
.mot{position:absolute;right:96px;top:150px}
</style></head><body>
<div class="top"></div>
${art.figure ? `<div class="fig">${esc(art.figure).replace(/([%$€₽]|so‘m|mlrd|mln)$/, '<b>$1</b>')}</div>` : ''}
<div class="mot">${motif()}</div>
<div class="bottom"></div>
<div class="logo">puls.</div>
<div class="url">pulsnotes.uz</div>
</body></html>`

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })
await page.setContent(html)
const out = join(dir, 'cover.png')
await page.screenshot({ path: out, type: 'png' })
await browser.close()
console.log(out)
