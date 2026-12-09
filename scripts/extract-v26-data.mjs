/**
 * V26 ichidagi namunaviy ma’lumotlarni (PULS_DATA, P18_COMPANIES, P18_CURATED)
 * tests/fixtures/v26-data.json ga chiqaradi. Rasmlar (assets) olib tashlanadi:
 * ular public/assets/v26 da alohida saqlanadi.
 * Ishga tushirish: node scripts/extract-v26-data.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'

const html = readFileSync(new URL('../docs/design/Puls_V26.html', import.meta.url), 'utf8')

function jsonAfter(marker) {
  const start = html.indexOf(marker)
  if (start < 0) throw new Error(`${marker} topilmadi`)
  let i = start + marker.length
  let depth = 0
  let inStr = false
  for (let j = i; j < html.length; j++) {
    const c = html[j]
    if (inStr) {
      if (c === '\\') j++
      else if (c === inStr) inStr = false
      continue
    }
    if (c === '"' || c === "'") inStr = c
    else if (c === '{' || c === '[') depth++
    else if (c === '}' || c === ']') {
      depth--
      if (depth === 0) return html.slice(i, j + 1)
    }
  }
  throw new Error(`${marker}: oxiri topilmadi`)
}

const data = JSON.parse(jsonAfter('PULS_DATA='))
delete data.assets
// JS obyekt literallari (kalitlar qo‘shtirnoqsiz) — faqat V26 dagi ishonchli matn.
const literal = (marker) => new Function(`return (${jsonAfter(marker)})`)()
data.companies = literal('const P18_COMPANIES=')
data.curated = literal('const P18_CURATED=')

writeFileSync(new URL('../tests/fixtures/v26-data.json', import.meta.url), JSON.stringify(data, null, 1) + '\n')
console.log(`v26-data.json: ${data.articles.length} material, ${Object.keys(data.companies).length} tashkilot`)
