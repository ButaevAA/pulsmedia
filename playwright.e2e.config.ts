import { defineConfig } from '@playwright/test'

/**
 * End-to-end to‘plami (PLAN.md 12.3 PR 14: AC-01, AC-12, AC-13): ishlab turgan production serverga qarshi.
 * Vizual to‘plamdan alohida (tests/visual). Avval `pnpm test:e2e:setup`, oxirida `pnpm test:e2e:teardown`.
 * Bitta worker: nashr oqimi ketma-ket va API kvotasi umumiy.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  workers: 1,
  fullyParallel: false,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] },
  },
  reporter: [['list']],
})
