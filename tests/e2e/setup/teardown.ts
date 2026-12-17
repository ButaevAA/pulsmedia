/** E2E tozalash: pnpm test:e2e:teardown. Holat faylidagi belgi bo‘yicha hamma test yozuvlari o‘chiriladi, keyin fayl ham. */
import fs from 'node:fs'

import { getPayload } from 'payload'
import config from '@payload-config'

import { cleanup, stateKeyIds } from './cleanup'
import { STATE_FILE } from './state'

if (!fs.existsSync(STATE_FILE)) {
  console.log('E2E holati yo‘q — tozalanadigan narsa yo‘q.')
  process.exit(0)
}
const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as { marker: string; api?: { keys?: Record<string, string> } }
const { marker } = state
const payload = await getPayload({ config })
const res = await cleanup(payload, marker, stateKeyIds(state))
fs.rmSync(STATE_FILE)
console.log(`E2E tozalandi (${marker}): ${res.articles} material, ${res.users} foydalanuvchi.`)
process.exit(0)
