// docs/design/Puls_V26.html dan etalon skrinshotlarni oladi.
// Natija: tests/visual/baselines/v26/<nom>-<kenglik>.png (git’ga kiritilmaydi, istalgan payt qayta yaratiladi).
// Ishlatish: node scripts/capture-v26-baselines.mjs [nom1,nom2...]
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'

const src = readFileSync('tests/visual/routes.ts', 'utf8')
const routes = [...src.matchAll(/name: '([^']+)', v26: '([^']+)'[^}]*?(sortCards: true)?\s*\}/g)].map((m) => ({ name: m[1], v26: m[2], sortCards: !!m[3] }))
const widths = [360, 390, 768, 1280, 1440]
const only = process.argv[2]?.split(',')
const outDir = 'tests/visual/baselines/v26'
mkdirSync(outDir, { recursive: true })

import { settle, shotOptions } from '../tests/visual/settle.mjs'

// V26 material ID → nashr vaqti (kartalarni saralash uchun).
const fixture = JSON.parse(readFileSync(new URL('../tests/fixtures/v26-data.json', import.meta.url), 'utf8'))
const publishedAt = Object.fromEntries(fixture.articles.map((a, i) => [a.id, [Date.parse(a.publishedAt), i]]))

/** Kartalarni eng yangisi birinchi qilib saralaydi (teng bo‘lsa — asl tartib), saytdagi qoida bilan bir xil. */
async function sortCards(page) {
  await page.evaluate((map) => {
    for (const list of document.querySelectorAll('main .v5-cards')) {
      const cards = [...list.querySelectorAll(':scope > article.v5-card')]
      cards.sort((a, b) => {
        const [ta, ia] = map[a.dataset.cardId], [tb, ib] = map[b.dataset.cardId]
        return tb - ta || ia - ib
      })
      // Birinchi rasm V26 da eager: tartib o‘zgargach ham birinchisi eager bo‘lsin.
      cards.forEach((c, i) => {
        list.append(c)
        const img = c.querySelector('img')
        if (img) img.loading = i === 0 ? 'eager' : 'lazy'
      })
      // Mobil banner joyi (6-kartadan keyin) saralashdan keyin ham o‘sha joyda qolsin.
      const slot = list.querySelector(':scope > .p25-mobile-slot')
      if (slot && cards[5]) cards[5].after(slot)
    }
  }, publishedAt)
}

const file = pathToFileURL(path.resolve('docs/design/Puls_V26.html')).href
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--no-sandbox'],
})
let count = 0
for (const width of widths) {
  for (const r of routes) {
    if (only && !only.includes(r.name)) continue
    // Har sahifa yangi oynada: V26 ba’zi marshrutlarda DOM’ni o‘zgartiradi (masalan, maqolada
    // kontekst panelini olib tashlaydi) va bu keyingi marshrutlarga o‘tib qolmasligi kerak.
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    await page.goto(file + '#/')
    await page.evaluate(() => localStorage.clear())
    await page.goto(file + r.v26)
    await page.reload()
    await page.waitForTimeout(800)
    if (r.sortCards) await sortCards(page)
    await settle(page)
    await page.screenshot({ path: path.join(outDir, `${r.name}-${width}.png`), fullPage: true, animations: 'disabled', ...shotOptions(page) })
    await page.close()
    count++
  }
}
await browser.close()
console.log(`${count} ta etalon skrinshot: ${outDir}`)
