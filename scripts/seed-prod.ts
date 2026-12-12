/**
 * Production boshlang‘ich ma’lumotlari (Docker runtime image’da): bo‘limlar, mualliflar, mavzular,
 * sayt sozlamalari — scripts/seed.ts ning o‘zi (idempotent, demo material yoki foydalanuvchi yo‘q).
 * Build vaqtida esbuild bilan dist/seed.mjs ga yig‘iladi (qarang: Dockerfile, docs/DEPLOY.md):
 *   docker compose -f docker-compose.prod.yml exec app node seed.mjs
 */
process.env.PAYLOAD_DISABLE_JOBS = '1'
await import('./seed')
export {}
