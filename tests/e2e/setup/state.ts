/**
 * E2E holati (foydalanuvchilar, ID’lar, tasodifiy parol) — gitignore’dagi vaqtinchalik faylda.
 * Parol har `pnpm test:e2e:setup` da qayta yaratiladi; repoga hech qachon yozilmaydi.
 */
import fs from 'node:fs'
import path from 'node:path'

export const STATE_DIR = path.resolve(process.cwd(), 'tests/e2e/.state')
export const STATE_FILE = path.join(STATE_DIR, 'e2e.json')

export type E2EState = {
  stamp: string
  /** Hamma test yozuvlarida uchraydigan belgi (teardown shu bo‘yicha tozalaydi). */
  marker: string
  password: string
  editor: { id: number; email: string }
  author: { id: number; email: string }
  sectionId: number
  authorId: number
  topicId: number
  orgId: number
  /** Nashr API’si (docs/editorial-api): servis hisobi va sinov kalitlari (faqat shu vaqtinchalik faylda). */
  api?: {
    serviceUser: { id: number; email: string }
    authorSlug: string
    topicSlug: string
    orgSlug: string
    keys: { draft: string; publish: string; revoked: string; expired: string; otherEnv: string }
  }
}

export function readState(): E2EState {
  if (!fs.existsSync(STATE_FILE)) throw new Error(`E2E holati yo‘q: avval \`pnpm test:e2e:setup\` ni ishga tushiring (${STATE_FILE}).`)
  return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as E2EState
}

export function writeState(state: E2EState) {
  fs.mkdirSync(STATE_DIR, { recursive: true })
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), { mode: 0o600 })
}
