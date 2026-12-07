import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/visual',
  timeout: 60_000,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] },
  },
  reporter: [['list']],
})
