// V26 ichidagi base64 rasmlarni alohida fayllarga chiqaradi.
// Ishlatish: node scripts/extract-v26-assets.mjs [docs/design/Puls_V26.html] [public/assets/v26]
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const src = process.argv[2] ?? 'docs/design/Puls_V26.html'
const outDir = process.argv[3] ?? 'public/assets/v26'

// V26 dagi tartib bo‘yicha nomlar (12 ta rasm). Tartib o‘zgarsa skript xato beradi.
const names = [
  'telegram-top-art', // .p7-top-art, 800×533, AI illustratsiya
  'telegram-phone-plane', // Telegram bloki, 800×800, AI illustratsiya
  'cover-business',
  'cover-payments',
  'cover-ai',
  'cover-security',
  'cover-tariffs',
  'cover-islamic',
  'cover-commerce',
  'cover-banking',
  'fimple-logo', // PNG, 2048×840
  'puls-phones-mockup', // puls. logotipli telefon maketlari (kanal reklamasi, AI)
]

const html = readFileSync(src, 'utf8')
const re = /data:image\/([a-z+]+);base64,([A-Za-z0-9+/=]+)/g
const found = [...html.matchAll(re)]
if (found.length !== names.length) {
  console.error(`Kutilgan ${names.length} ta rasm, topildi ${found.length}. Nomlar ro‘yxatini yangilang.`)
  process.exit(1)
}
mkdirSync(outDir, { recursive: true })
const manifest = []
found.forEach((m, i) => {
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1].replace('+xml', '')
  const buf = Buffer.from(m[2], 'base64')
  const file = `${names[i]}.${ext}`
  writeFileSync(path.join(outDir, file), buf)
  manifest.push({ name: names[i], file, bytes: buf.length, md5: createHash('md5').update(buf).digest('hex') })
})
writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.table(manifest)
