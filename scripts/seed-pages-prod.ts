/**
 * Production: footer sahifalari matni (faqat bo‘sh bo‘lsa). Build vaqtida dist/seed-pages-prod.mjs ga yig‘iladi,
 * image’da seed-pages.mjs:  docker compose -f docker-compose.prod.yml exec app node seed-pages.mjs
 */
process.env.PAYLOAD_DISABLE_JOBS = '1'
await import('./seed-pages-run')
export {}
