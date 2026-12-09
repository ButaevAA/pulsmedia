// docs/design/Puls_V26.html dan etalon skrinshotlarni oladi.
// Natija: tests/visual/baselines/v26/<nom>-<kenglik>.png (git’ga kiritilmaydi, istalgan payt qayta yaratiladi).
// Ishlatish: node scripts/capture-v26-baselines.mjs [nom1,nom2...]
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'

const src = readFileSync('tests/visual/routes.ts', 'utf8')
const routes = [...src.matchAll(/name: '([^']+)', v26: '([^']+)'/g)].map((m) => ({ name: m[1], v26: m[2] }))
const widths = [360, 390, 768, 1280, 1440]
const only = process.argv[2]?.split(',')
const outDir = 'tests/visual/baselines/v26'
mkdirSync(outDir, { recursive: true })

import { settle, shotOptions } from '../tests/visual/settle.mjs'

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
    await settle(page)
    await page.screenshot({ path: path.join(outDir, `${r.name}-${width}.png`), fullPage: true, animations: 'disabled', ...shotOptions(page) })
    await page.close()
    count++
  }
}
await browser.close()
console.log(`${count} ta etalon skrinshot: ${outDir}`)
