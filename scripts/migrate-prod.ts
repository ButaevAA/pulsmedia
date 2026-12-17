/**
 * Production migratsiyalari (Docker runtime image’da, server ishga tushishidan oldin).
 *
 * Standalone image’da payload CLI va TypeScript yuklovchisi yo‘q, shuning uchun bu fayl build
 * vaqtida esbuild bilan bitta dist/migrate-prod.mjs ga (image’da: migrate.mjs) yig‘iladi (qarang: Dockerfile). Migratsiyalar
 * src/migrations/index.ts dan olinadi, ya’ni `pnpm migrate` bilan bir xil ro‘yxat.
 */
import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Migration } from 'payload'

import config from '../src/payload.config'
import { migrations } from '../src/migrations'

process.env.PAYLOAD_MIGRATING = 'true'
process.env.PAYLOAD_DISABLE_JOBS = '1'

const payload = await getPayload({ config, disableOnInit: true })

// Qaytarish: `node migrate.mjs down name=<migratsiya>` — faqat ko‘rsatilgan BITTA migratsiyaning down() qismi,
// bitta tranzaksiyada, payload_migrations dan yozuvi bilan birga (standalone image’da migratsiya fayllari yo‘q,
// shuning uchun payload’ning migrate:down’i bu yerda ishlamaydi). Docs: docs/editorial-api/MIGRATION_ROLLBACK.md.
if (process.argv[2] === 'down') {
  const name = process.argv.slice(3).find((a) => a.startsWith('name='))?.slice(5)
  const target = (migrations as Array<{ name: string; down: (args: never) => Promise<void> }>).find((m) => m.name === name)
  if (!name || !target) {
    payload.logger.error(`Foydalanish: node migrate.mjs down name=<migratsiya nomi>. Topilmadi: ${name ?? '(nom yo‘q)'}`)
    process.exit(2)
  }
  const applied = await payload.find({ collection: 'payload-migrations', where: { name: { equals: name } }, limit: 1, depth: 0 })
  if (!applied.docs.length) {
    payload.logger.info(`${name}: qo‘llanmagan — qaytariladigan narsa yo‘q.`)
    process.exit(0)
  }
  const drizzle = (payload.db as unknown as { drizzle: { transaction: (fn: (tx: { execute: (q: unknown) => Promise<unknown> }) => Promise<void>) => Promise<void> } }).drizzle
  try {
    await drizzle.transaction(async (tx) => {
      await target.down({ db: tx, payload, req: {} } as never)
      await tx.execute(sql`DELETE FROM "payload_migrations" WHERE "name" = ${name}`)
    })
    payload.logger.info(`Qaytarildi: ${name}`)
  } catch (err) {
    payload.logger.error({ err, msg: `Qaytarish xatosi (${name}), tranzaksiya bekor qilindi` })
    process.exit(1)
  }
  await payload.db.destroy?.()
  process.exit(0)
}

try {
  // Payload’ning Migration turi up/down argumentini `unknown` deb e’lon qiladi (pnpm migrate ham shu ro‘yxatni ishlatadi).
  await payload.db.migrate({ migrations: migrations as unknown as Migration[] })
  payload.logger.info('Migratsiyalar tayyor.')
} catch (err) {
  payload.logger.error({ err, msg: 'Migratsiya xatosi' })
  process.exit(1)
}
await payload.db.destroy?.()
process.exit(0)
