/** Production’da indekslash o‘chirgichi (Docker runtime image’da): scripts/indexing.ts. Qarang: dist/indexing.mjs, Dockerfile. */
process.env.PAYLOAD_DISABLE_JOBS = '1'
await import('./indexing')
export {}
