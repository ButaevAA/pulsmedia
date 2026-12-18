/**
 * Footer sahifalari matnini faqat bo‘sh bo‘lsa to‘ldiradi (scripts/seed-pages.ts). Idempotent:
 * qayta ishga tushirilsa, matni bor sahifalarga tegmaydi.
 * Lokal: pnpm seed:pages · Production: node seed-pages.mjs (docs/DEPLOY.md)
 */
import { getPayload } from 'payload'

import config from '../src/payload.config'
import { seedPages } from './seed-pages'

const payload = await getPayload({ config })
const done = await seedPages(payload)
console.log(done.length ? `Sahifalar to‘ldirildi: ${done.join(', ')}` : 'Sahifalar matni bor — hech narsa o‘zgarmadi.')
process.exit(0)
