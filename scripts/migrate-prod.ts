/**
 * Production migratsiyalari (Docker runtime image’da, server ishga tushishidan oldin).
 *
 * Standalone image’da payload CLI va TypeScript yuklovchisi yo‘q, shuning uchun bu fayl build
 * vaqtida esbuild bilan bitta dist/migrate.mjs ga yig‘iladi (qarang: Dockerfile). Migratsiyalar
 * src/migrations/index.ts dan olinadi, ya’ni `pnpm migrate` bilan bir xil ro‘yxat.
 */
import { getPayload, type Migration } from 'payload'

import config from '../src/payload.config'
import { migrations } from '../src/migrations'

process.env.PAYLOAD_MIGRATING = 'true'
process.env.PAYLOAD_DISABLE_JOBS = '1'

const payload = await getPayload({ config, disableOnInit: true })
try {
  // Payload’ning Migration turi up/down argumentini `unknown` deb e’lon qiladi (pnpm migrate ham shu ro‘yxatni ishlatadi).
  // Payload’ning Migration turi up/down argumentini `unknown` deb e’lon qiladi (pnpm migrate ham shu ro‘yxatni ishlatadi).
  await payload.db.migrate({ migrations: migrations as unknown as Migration[] })
  payload.logger.info('Migratsiyalar tayyor.')
} catch (err) {
  payload.logger.error({ err, msg: 'Migratsiya xatosi' })
  process.exit(1)
}
await payload.db.destroy?.()
process.exit(0)
