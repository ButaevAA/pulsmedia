import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { expect, test } from '@playwright/test'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

import { visualRoutes, widths } from './routes'
import { settle, shotOptions } from './settle.mjs'

// Yangi sayt sahifasini V26 etaloni bilan piksel bo‘yicha solishtiradi.
// Avval: pnpm v26:baselines (etalonlar), sayt esa PLAYWRIGHT_BASE_URL da ishlab turishi kerak.
const MAX_DIFF_RATIO = Number(process.env.VISUAL_MAX_DIFF ?? '0.005') // 0,5%
const baseDir = 'tests/visual/baselines/v26'
const outDir = 'tests/visual/output'

for (const route of visualRoutes) {
  for (const width of widths) {
    test(`${route.name} @ ${width}px V26 bilan bir xil`, async ({ page }) => {
      test.skip(!route.site, 'Sahifa hali qurilmagan')
      const baseline = path.join(baseDir, `${route.name}-${width}.png`)
      test.skip(!existsSync(baseline), 'Etalon yo‘q: pnpm v26:baselines')

      await page.setViewportSize({ width, height: 900 })
      await page.goto(route.site!)
      await page.waitForLoadState('networkidle')
      if (route.reload) {
        await page.reload()
        await page.waitForLoadState('networkidle')
      }
      await settle(page)
      const actual = PNG.sync.read(await page.screenshot({ fullPage: true, animations: 'disabled', ...shotOptions(page) }))
      const expected = PNG.sync.read(readFileSync(baseline))

      expect(actual.height, 'sahifa balandligi V26 bilan bir xil bo‘lishi kerak').toBe(expected.height)
      const diff = new PNG({ width: expected.width, height: expected.height })
      const pixels = pixelmatch(expected.data, actual.data, diff.data, expected.width, expected.height, { threshold: 0.1 })
      const ratio = pixels / (expected.width * expected.height)
      if (ratio > MAX_DIFF_RATIO) {
        mkdirSync(outDir, { recursive: true })
        writeFileSync(path.join(outDir, `${route.name}-${width}-diff.png`), PNG.sync.write(diff))
      }
      expect(ratio, `farq ${(ratio * 100).toFixed(2)}%`).toBeLessThanOrEqual(MAX_DIFF_RATIO)
    })
  }
}
