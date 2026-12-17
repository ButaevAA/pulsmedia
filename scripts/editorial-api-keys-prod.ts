/**
 * Production’da API kalitlari (Docker runtime image’da): scripts/editorial-api-keys.ts ning o‘zi.
 *   docker compose … exec -T app node editorial-api-keys.mjs list
 */
process.env.PAYLOAD_DISABLE_JOBS = '1'
await import('./editorial-api-keys')
export {}
