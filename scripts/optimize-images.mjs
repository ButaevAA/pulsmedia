// public/assets/v26 dagi asl rasmlardan responsive WebP/AVIF variantlar yaratadi.
// Natija: public/assets/v26/opt/<nom>-<kenglik>.<format> va sizes.json (aniq o‘lchamlar bilan).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const dir = process.argv[2] ?? 'public/assets/v26'
const out = path.join(dir, 'opt')
const widths = [400, 800, 1200, 1600]
const manifest = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8'))
mkdirSync(out, { recursive: true })

const result = {}
for (const item of manifest) {
  const input = path.join(dir, item.file)
  const meta = await sharp(input).metadata()
  result[item.name] = { width: meta.width, height: meta.height, variants: [] }
  for (const w of widths.filter((w) => w <= meta.width)) {
    for (const format of ['avif', 'webp']) {
      const file = `${item.name}-${w}.${format}`
      const info = await sharp(input)
        .resize({ width: w })
        [format]({ quality: format === 'avif' ? 55 : 80 })
        .toFile(path.join(out, file))
      result[item.name].variants.push({ file, format, width: info.width, height: info.height, bytes: info.size })
    }
  }
}
writeFileSync(path.join(out, 'sizes.json'), JSON.stringify(result, null, 2) + '\n')
console.log(Object.entries(result).map(([k, v]) => `${k}: ${v.width}×${v.height}, ${v.variants.length} variant`).join('\n'))
