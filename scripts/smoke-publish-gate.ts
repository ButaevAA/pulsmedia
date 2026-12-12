/**
 * Tahririy oqim va nashr darvozasini lokal API orqali, foydalanuvchi obyektlari bilan tekshiradi
 * (PLAN.md 6, 7.3, 7.5, 7.6). Ishga tushirish: pnpm smoke:publish  (seed’dan keyin).
 * Test materiallari, foydalanuvchilar, redirectlar, audit yozuvlari va vazifalar oxirida o‘chiriladi.
 */
import { schedulePublishHandler } from '@payloadcms/ui/utilities/schedulePublishHandler'
import { createLocalReq, getPayload } from 'payload'
import config from '@payload-config'

import { articlePath } from '../src/hooks/articles'

const lex = (text: string) => ({
  root: { type: 'root', version: 1, direction: 'ltr', format: '', indent: 0, children: [
    { type: 'paragraph', version: 1, direction: 'ltr', format: '', indent: 0, textFormat: 0, children: [
      { type: 'text', version: 1, text, format: 0, detail: 0, mode: 'normal', style: '' },
    ] },
  ] },
})

const payload = await getPayload({ config })
let failed = 0
const ok = (name: string, cond: unknown, extra = '') => {
  if (cond) console.log(`✓ ${name}${extra ? ` (${extra})` : ''}`)
  else { failed++; console.log(`✗ ${name}${extra ? ` (${extra})` : ''}`) }
}
const check = async (name: string, fn: () => Promise<unknown>, expectError: RegExp | null) => {
  try {
    await fn()
    if (expectError) { failed++; console.log(`✗ ${name}: xato kutilgan edi`) } else console.log(`✓ ${name}`)
  } catch (e) {
    const msg = (e as Error).message
    if (expectError && expectError.test(msg)) console.log(`✓ ${name} → ${msg.slice(0, 120)}`)
    else { failed++; console.log(`✗ ${name}: ${msg}`) }
  }
}

const section = (await payload.find({ collection: 'sections', where: { key: { equals: 'banks' } }, limit: 1 })).docs[0]
const author = (await payload.find({ collection: 'authors', limit: 1 })).docs[0]
const stamp = Date.now()
const mkUser = (role: string) =>
  payload.create({ collection: 'users', data: { email: `${role}-${stamp}@example.test`, password: `smoke-${stamp}-pw`, role } as never })
const admin = await mkUser('admin')
const editor = await mkUser('editor')
const writer = await mkUser('author')
const asUser = <T extends object>(user: unknown, extra: T) => ({ ...extra, user: user as never, overrideAccess: false })

const base = { section: section.id, format: 'news', authors: [author.id], sources: [{ name: 'CBU', url: 'https://cbu.uz/' }] }
const variant = (l: 'uz' | 'ru' | 'en', n = '') => ({
  title: { uz: `Markaziy bank stavkani saqladi ${stamp}${n}`, ru: `ЦБ сохранил ставку ${stamp}${n}`, en: `Central bank holds rate ${stamp}${n}` }[l],
  lead: { uz: 'Regulyator asosiy stavkani 14% darajasida saqladi.', ru: 'Регулятор сохранил ключевую ставку на уровне 14%.', en: 'The regulator kept the key rate at 14%.' }[l],
  keyPoints: [{ text: { uz: 'Stavka 14%', ru: 'Ставка 14%', en: 'Rate at 14%' }[l] }],
  body: lex({ uz: 'Markaziy bank asosiy stavkani o‘zgarishsiz qoldirdi, deb xabar berdi regulyator.', ru: 'Центробанк сохранил ставку, сообщил регулятор.', en: 'The central bank kept the rate unchanged, the regulator said.' }[l]),
  translationStatus: 'ready',
})
const read = async (id: number, locale: 'uz' | 'ru' | 'en' = 'uz', draft = false) =>
  (await payload.findByID({ collection: 'articles', id, locale, depth: 0, draft })) as unknown as Record<string, any>
const audit = async (action: string, article: number) =>
  (await payload.find({ collection: 'audit-log', where: { and: [{ action: { equals: action } }, { article: { equals: article } }] }, sort: '-createdAt', depth: 0 })).docs as Array<Record<string, any>>

// ── 1. Muallif: o‘z draftini yaratadi, nashr / tasdiq / istisno / rejalashtirish mumkin emas ──
const draft = await payload.create({ collection: 'articles', locale: 'uz', draft: true, data: { ...base, ...variant('uz'), _status: 'draft' } as never, ...asUser(writer, {}) })
ok('Muallif draft yaratadi; createdBy = muallif', (draft as any).createdBy === writer.id || (draft as any).createdBy?.id === writer.id, `#${draft.id}`)

await check('Muallif nashr qila olmaydi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { _status: 'published' } as never, ...asUser(writer, {}) }), /not allowed|Muallif nashr qila olmaydi/i)
await check('Muallif tasdiqlay olmaydi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', draft: true, data: { workflow: 'approved' } as never, ...asUser(writer, {}) }), /tasdiqlay olmaydi/)
await check('Muallif istisno qo‘ya olmaydi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', draft: true, data: { publishException: { enabled: true, reason: 'Tezkor yangilik, tarjima keyin' } } as never, ...asUser(writer, {}) }), /muharrir yoki admin/)
await check('Muallif nashrni rejalashtira olmaydi', async () => {
  const req = await createLocalReq({ user: writer as never }, payload)
  await schedulePublishHandler({ type: 'publish', date: new Date(Date.now() + 3600e3), doc: { relationTo: 'articles', value: String(draft.id) }, req } as never)
}, /not allowed|forbidden/i)
await check('Muallif robots (noindex) qo‘ya olmaydi — maydon e’tiborsiz qoldiriladi', async () => {
  await payload.update({ collection: 'articles', id: draft.id, locale: 'uz', draft: true, data: { robots: { noindex: true } } as never, ...asUser(writer, {}) })
  if ((await read(draft.id, 'uz', true)).robots?.noindex) throw new Error('noindex saqlandi')
}, null)
await check('Muallif boshqa muallifning draftini tahrirlay olmaydi', async () => {
  const other = await payload.create({ collection: 'users', data: { email: `author2-${stamp}@example.test`, password: `smoke-${stamp}-pw`, role: 'author' } as never })
  await payload.update({ collection: 'articles', id: draft.id, locale: 'uz', draft: true, data: { lead: 'x' } as never, ...asUser(other, {}) })
}, /not allowed|not found/i)
await check('Muallif: Draft → Tahrirda', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', draft: true, data: { workflow: 'in_review' } as never, ...asUser(writer, {}) }), null)
await check('Tahrirdagi materialni muallif endi tahrirlay olmaydi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', draft: true, data: { lead: 'O‘zgartirish' } as never, ...asUser(writer, {}) }), /not allowed|not found|muharrirga yuborilgan/i)

ok('Muallif vazifalarni (payload-jobs run/queue) qo‘lda ishga tushira olmaydi', !(await payload.config.jobs.access?.run?.({ req: { user: writer } } as never)) && !(await payload.config.jobs.access?.queue?.({ req: { user: writer } } as never)) && !!(await payload.config.jobs.access?.run?.({ req: { user: editor } } as never)))

// ── 2. Muharrir: tasdiqsiz nashr yo‘q; tasdiq; istisno sabab bilan ──
await check('Tasdiqsiz nashr bloklanadi (muharrir ham)', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { _status: 'published', publishException: { enabled: true, reason: 'Shoshilinch yangilik, tarjima 2 soatda.' } } as never, ...asUser(editor, {}) }), /Tasdiqlanmagan holat/)
await check('Muharrir tasdiqlaydi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', draft: true, data: { workflow: 'approved' } as never, ...asUser(editor, {}) }), null)
{
  const d = await read(draft.id, 'uz', true)
  ok('approvedBy = muharrir, approvedAt yozildi', d.approvedBy === editor.id && !!d.approvedAt)
  ok('Audit: approve', (await audit('approve', draft.id)).some((a) => a.user === editor.id))
}
await check('RU/EN yo‘q — nashr bloklanadi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { _status: 'published', publishException: { enabled: false } } as never, ...asUser(editor, {}) }), /Nashrga tayyor emas/)
await check('Qisqa sababli istisno — bloklanadi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { _status: 'published', publishException: { enabled: true, reason: 'test' } } as never, ...asUser(editor, {}) }), /sababi juda qisqa/)
await check('Sababli istisno — muharrir nashr qiladi', () =>
  payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { _status: 'published', publishException: { enabled: true, reason: 'Shoshilinch yangilik, tarjima 2 soatda.' } } as never, ...asUser(editor, {}) }), null)
{
  const pub = await read(draft.id)
  ok('Nashr: holat, liveLocales=[uz], firstPublishedAt; approvedBy o‘zgarmadi', pub._status === 'published' && JSON.stringify(pub.liveLocales) === '["uz"]' && !!pub.firstPublishedAt && pub.approvedBy === editor.id)
  const ex = (await audit('publish_exception', draft.id))[0]
  ok('Audit: istisno bilan nashr (kim, sabab, tillar)', ex && ex.user === editor.id && /Shoshilinch/.test(ex.reason) && JSON.stringify(ex.localesPublished) === '["uz"]' && JSON.stringify(ex.localesMissing) === '["ru","en"]')
}

// ── 3. Slug o‘zgarishi: 301 + audit (to‘g‘ridan-to‘g‘ri va draft orqali); RU tilida (req.locale regressiyasi) ──
const uzOld = articlePath('uz', 'banks', (await read(draft.id)).slug)!
await check('Slug o‘zgarsa — 301 va audit', async () => {
  await payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { slug: `stavka-${stamp}`, _status: 'published' } as never, ...asUser(editor, {}) })
  const to = `/uz/banklar/stavka-${stamp}/`
  const r = await payload.find({ collection: 'redirects', where: { and: [{ from: { equals: uzOld } }, { to: { equals: to } }] } })
  if (!r.totalDocs) throw new Error('redirect topilmadi')
  const a = (await audit('slug_change', draft.id))[0]
  if (!a || a.fromUrl !== uzOld || a.toUrl !== to) throw new Error('audit yozuvi yo‘q')
}, null)
await check('Slug draftda o‘zgarib, keyin nashr qilinsa ham — 301', async () => {
  await payload.update({ collection: 'articles', id: draft.id, locale: 'uz', draft: true, data: { slug: `stavka-v2-${stamp}` } as never, ...asUser(editor, {}) })
  await payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { _status: 'published' } as never, ...asUser(editor, {}) })
  const r = await payload.find({ collection: 'redirects', where: { and: [{ from: { equals: `/uz/banklar/stavka-${stamp}/` } }, { to: { equals: `/uz/banklar/stavka-v2-${stamp}/` } }] } })
  if (!r.totalDocs) throw new Error('redirect topilmadi')
  const chain = await payload.find({ collection: 'redirects', where: { from: { equals: uzOld } } })
  if (chain.docs[0]?.to !== `/uz/banklar/stavka-v2-${stamp}/`) throw new Error('zanjir qisqartirilmadi')
}, null)

// Uch tilli material: RU slug o‘zgarishi RU manzili uchun 301 beradi (avval req.locale 'all'ga almashib, UZ yo‘li yozilardi).
const full = await payload.create({ collection: 'articles', locale: 'uz', draft: true, data: { ...base, ...variant('uz', ' B'), workflow: 'approved' } as never, ...asUser(editor, {}) })
for (const l of ['ru', 'en'] as const) await payload.update({ collection: 'articles', id: full.id, locale: l, draft: true, data: variant(l, ' B') as never, ...asUser(editor, {}) })
await check('Uch til tayyor, tasdiqlangan — muharrir nashr qiladi', () =>
  payload.update({ collection: 'articles', id: full.id, locale: 'uz', data: { _status: 'published' } as never, ...asUser(editor, {}) }), null)
ok('Uch tilda nashr — liveLocales uz,ru,en', JSON.stringify((await read(full.id)).liveLocales) === '["uz","ru","en"]')
const ruOld = articlePath('ru', 'banks', (await read(full.id, 'ru')).slug)!
await check('RU slug o‘zgarsa — RU manzili uchun 301 (locale saqlanadi)', async () => {
  await payload.update({ collection: 'articles', id: full.id, locale: 'ru', data: { slug: `stavka-ru-${stamp}`, _status: 'published' } as never, ...asUser(editor, {}) })
  const to = articlePath('ru', 'banks', `stavka-ru-${stamp}`)!
  const r = await payload.find({ collection: 'redirects', where: { and: [{ from: { equals: ruOld } }, { to: { equals: to } }] } })
  if (!r.totalDocs) throw new Error(`redirect ${ruOld} → ${to} topilmadi`)
  const ru = await read(full.id, 'ru')
  const uz = await read(full.id, 'uz')
  if (ru.slug !== `stavka-ru-${stamp}` || uz.slug === `stavka-ru-${stamp}`) throw new Error('slug noto‘g‘ri tilga yozildi')
}, null)

// ── 4. Tasdiqdan chiqarish approvedBy’ni tozalaydi; nashrdan olish audit’ga yoziladi ──
await check('Draftga qaytarilsa approvedBy tozalanadi', async () => {
  await payload.update({ collection: 'articles', id: full.id, locale: 'uz', draft: true, data: { workflow: 'draft' } as never, ...asUser(editor, {}) })
  const d = await read(full.id, 'uz', true)
  if (d.approvedBy || d.approvedAt) throw new Error(`approvedBy=${d.approvedBy}`)
}, null)
await check('Nashrdan olish — audit', async () => {
  await payload.update({ collection: 'articles', id: draft.id, locale: 'uz', data: { _status: 'draft' } as never, ...asUser(editor, {}) })
  if ((await read(draft.id))._status !== 'draft') throw new Error('nashrdan olinmadi')
  if (!(await audit('unpublish', draft.id)).length) throw new Error('audit yozuvi yo‘q')
}, null)

await check('Bir xil slug — bloklanadi', () =>
  payload.create({ collection: 'articles', locale: 'uz', data: { ...base, ...variant('uz', ' C'), slug: `stavka-v2-${stamp}`, workflow: 'approved', _status: 'published', publishException: { enabled: true, reason: 'Tezkor yangilik, tarjima keyin' } } as never, ...asUser(editor, {}) }), /Nashrga tayyor emas/)

// ── 5. Rejalashtirilgan nashr: tayyor bo‘lmagan material nashr qilinmaydi, sabab yoziladi; tayyori nashr qilinadi ──
const queue = async (id: number) => {
  const req = await createLocalReq({ user: editor as never }, payload)
  const res = await schedulePublishHandler({ type: 'publish', date: new Date(Date.now() - 1000), doc: { relationTo: 'articles', value: String(id) }, req } as never)
  if ((res as { error?: string }).error) throw new Error((res as { error: string }).error)
  const job = (await payload.find({ collection: 'payload-jobs', where: { and: [{ taskSlug: { equals: 'schedulePublish' } }, { 'input.doc.value': { equals: String(id) } }] }, sort: '-createdAt', limit: 1 })).docs[0]
  await payload.jobs.runByID({ id: job.id })
  return (await payload.findByID({ collection: 'payload-jobs', id: job.id, depth: 0 }).catch(() => null)) as Record<string, any> | null
}
const notReady = await payload.create({ collection: 'articles', locale: 'uz', draft: true, data: { ...base, ...variant('uz', ' D'), keyPoints: [], workflow: 'approved', publishException: { enabled: true, reason: 'Faqat o‘zbekcha, rejalashtirilgan test' } } as never, ...asUser(editor, {}) })
await check('Rejalashtirilgan nashr: tayyor emas → nashr qilinmaydi, sabab yoziladi', async () => {
  const job = await queue(notReady.id)
  const a = await read(notReady.id)
  if (a._status === 'published') throw new Error('nashr qilindi')
  if (!job?.hasError) throw new Error('vazifa xatosiz tugadi')
  const f = (await audit('schedule_failed', notReady.id))[0]
  if (!f || !/Asosiy fikrlar/.test(f.reason) || f.user !== editor.id) throw new Error(`audit: ${JSON.stringify(f)}`)
}, null)
await payload.update({ collection: 'articles', id: full.id, locale: 'uz', draft: true, data: { workflow: 'approved' } as never, ...asUser(editor, {}) })
await payload.update({ collection: 'articles', id: full.id, locale: 'uz', data: { _status: 'draft' } as never, ...asUser(editor, {}) })
await check('Rejalashtirilgan nashr: tayyor va tasdiqlangan → nashr qilinadi (audit: rejalashtirilgan)', async () => {
  await queue(full.id)
  if ((await read(full.id))._status !== 'published') throw new Error('nashr qilinmadi')
  const p = (await audit('publish', full.id))[0]
  if (!p?.details?.scheduled || p.user !== editor.id) throw new Error(`audit: ${JSON.stringify(p)}`)
}, null)

// ── 6. Rollar va audit jurnali ruxsatlari ──
await check('Rol o‘zgarishi — audit', async () => {
  await payload.update({ collection: 'users', id: writer.id, data: { role: 'editor' } as never, ...asUser(admin, {}) })
  const r = await payload.find({ collection: 'audit-log', where: { and: [{ action: { equals: 'role_change' } }, { targetUser: { equals: writer.id } }] }, depth: 0 })
  if (!r.docs[0] || (r.docs[0] as any).user !== admin.id) throw new Error('audit yozuvi yo‘q')
  await payload.update({ collection: 'users', id: writer.id, data: { role: 'author' } as never, ...asUser(admin, {}) })
}, null)
await check('Muallif rolini o‘zi ko‘tara olmaydi', async () => {
  await payload.update({ collection: 'users', id: writer.id, data: { role: 'admin' } as never, ...asUser(writer, {}) })
  if ((await payload.findByID({ collection: 'users', id: writer.id })).role !== 'author') throw new Error('rol o‘zgardi')
}, null)
await check('Audit jurnalini muallif o‘qiy olmaydi', () => payload.find({ collection: 'audit-log', ...asUser(writer, {}) }), /not allowed/i)
await check('Audit jurnalini muharrir o‘qiydi', () => payload.find({ collection: 'audit-log', limit: 1, ...asUser(editor, {}) }), null)
await check('Audit yozuvini API orqali yaratib bo‘lmaydi (admin ham)', () =>
  payload.create({ collection: 'audit-log', data: { action: 'publish', summary: 'soxta' } as never, ...asUser(admin, {}) }), /not allowed/i)
await check('Audit yozuvini o‘chirib bo‘lmaydi (admin ham)', async () => {
  const one = (await payload.find({ collection: 'audit-log', limit: 1 })).docs[0]
  await payload.delete({ collection: 'audit-log', id: one.id, ...asUser(admin, {}) })
}, /not allowed/i)

// Tozalash: test ma’lumotlari bazada qolmasin (vizual testlar so‘nggi yangiliklarga tayanadi).
const ids = [draft.id, full.id, notReady.id]
await payload.delete({ collection: 'audit-log', where: { or: [{ article: { in: ids } }, { targetUser: { equals: writer.id } }] } })
await payload.delete({ collection: 'payload-jobs', where: { 'input.doc.value': { in: ids.map(String) } } }).catch(() => null)
await payload.delete({ collection: 'articles', where: { id: { in: ids } } })
await payload.delete({ collection: 'articles', where: { title: { contains: String(stamp) } } })
await payload.delete({ collection: 'redirects', where: { or: [{ to: { contains: String(stamp) } }, { from: { contains: String(stamp) } }] } })
await payload.delete({ collection: 'users', where: { email: { contains: String(stamp) } } })

console.log(failed ? `\n${failed} ta tekshiruv muvaffaqiyatsiz` : '\nHammasi o‘tdi')
process.exit(failed ? 1 : 0)
