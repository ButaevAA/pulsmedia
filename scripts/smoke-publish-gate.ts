/**
 * Nashr darvozasini lokal API orqali tekshiradi (PLAN.md 7.6).
 * Ishga tushirish: pnpm smoke:publish  (seed’dan keyin, bo‘sh test bazasida)
 */
import { getPayload } from 'payload'
import config from '@payload-config'

const lex = (text: string) => ({
  root: { type: 'root', version: 1, direction: 'ltr', format: '', indent: 0, children: [
    { type: 'paragraph', version: 1, direction: 'ltr', format: '', indent: 0, textFormat: 0, children: [
      { type: 'text', version: 1, text, format: 0, detail: 0, mode: 'normal', style: '' },
    ] },
  ] },
})

const payload = await getPayload({ config })
let failed = 0
const check = async (name: string, fn: () => Promise<unknown>, expectError: RegExp | null) => {
  try {
    await fn()
    if (expectError) { failed++; console.log(`✗ ${name}: xato kutilgan edi`) } else console.log(`✓ ${name}`)
  } catch (e) {
    const msg = (e as Error).message
    if (expectError && expectError.test(msg)) console.log(`✓ ${name} → ${msg.slice(0, 110)}`)
    else { failed++; console.log(`✗ ${name}: ${msg}`) }
  }
}

const section = (await payload.find({ collection: 'sections', where: { key: { equals: 'banks' } }, limit: 1 })).docs[0]
const author = (await payload.find({ collection: 'authors', limit: 1 })).docs[0]
const stamp = Date.now()
const mkUser = (role: string) =>
  payload.create({ collection: 'users', data: { email: `${role}-${stamp}@example.test`, password: 'test-pass-123', role } as never })
const editor = await mkUser('editor')
const writer = await mkUser('author')

const base = {
  section: section.id,
  format: 'news',
  authors: [author.id],
  sources: [{ name: 'CBU', url: 'https://cbu.uz/' }],
}
const uz = {
  title: `Markaziy bank asosiy stavkani o‘zgarishsiz qoldirdi ${stamp}`,
  lead: 'Regulyator stavkani 14% darajasida saqladi.',
  keyPoints: [{ text: 'Stavka 14%' }],
  body: lex('Markaziy bank asosiy stavkani o‘zgarishsiz qoldirdi, deb xabar berdi regulyator.'),
  translationStatus: 'ready',
}

const draft = await payload.create({ collection: 'articles', locale: 'uz', data: { ...base, ...uz, _status: 'draft' } as never, draft: true, user: writer, overrideAccess: false })
console.log(`Qoralama: #${draft.id}, slug=${(draft as { slug?: string }).slug}`)

await check('Muallif nashr qila olmaydi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { _status: 'published' } as never, user: writer, overrideAccess: false }), /Muallif nashr qila olmaydi/)

await check('RU/EN yo‘q — nashr bloklanadi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { _status: 'published' } as never, user: editor }), /Nashrga tayyor emas/)

await check('Sababsiz istisno — bloklanadi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { _status: 'published', publishException: { enabled: true } } as never, user: editor }), /Nashrga tayyor emas/)

await check('Sababli istisno — nashr qilinadi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { _status: 'published', publishException: { enabled: true, reason: 'Shoshilinch yangilik, tarjima 2 soatda.' } } as never, user: editor }), null)

const pub = (await payload.findByID({ collection: 'articles', id: draft.id, locale: 'uz', depth: 0 })) as unknown as Record<string, unknown>
console.log(`  holat=${pub._status} approvedBy=${pub.approvedBy} firstPublishedAt=${pub.firstPublishedAt ? 'bor' : 'yo‘q'}`)
if (pub._status !== 'published' || pub.approvedBy !== editor.id || !pub.firstPublishedAt) failed++

await check('Slug o‘zgarsa — 301 yaratiladi', async () => {
  await payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { slug: `stavka-${stamp}`, _status: 'published' } as never, user: editor })
  const r = await payload.find({ collection: 'redirects', where: { to: { equals: `/uz/banklar/stavka-${stamp}/` } } })
  if (!r.totalDocs) throw new Error(`redirect topilmadi`)
}, null)

await check('Bir xil slug — bloklanadi', () =>
  payload.create({ collection: 'articles', locale: 'uz', data: { ...base, ...uz, slug: `stavka-${stamp}`, _status: 'published', publishException: { enabled: true, reason: 'test' } } as never, user: editor }), /Nashrga tayyor emas/)

// Tozalash: test materiallari bazada qolmasin (vizual testlar so‘nggi yangiliklarga tayanadi).
await payload.delete({ collection: 'articles', where: { title: { contains: String(stamp) } } })
await payload.delete({ collection: 'redirects', where: { to: { contains: `stavka-${stamp}` } } })
await payload.delete({ collection: 'users', where: { email: { contains: String(stamp) } } })

console.log(failed ? `\n${failed} ta tekshiruv muvaffaqiyatsiz` : '\nHammasi o‘tdi')
process.exit(failed ? 1 : 0)
