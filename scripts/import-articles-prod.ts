/**
 * Production’da materiallar importi (Docker runtime image’da): scripts/import-articles.ts ning o‘zi.
 * Build vaqtida esbuild bilan dist/import-articles.mjs ga yig‘iladi (qarang: Dockerfile, content/articles/README.md):
 *   docker compose … exec -T app node import-articles.mjs - publish as=muharrir@email < bundle.json
 */
process.env.PAYLOAD_DISABLE_JOBS = '1'
await import('./import-articles')
export {}
