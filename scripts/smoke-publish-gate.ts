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

// Vaqtinchalik mavzu va tashkilot (asosiy seed’da ular bo‘lmasligi mumkin; oxirida o‘chiriladi).
const topic = await payload.create({ collection: 'topics', locale: 'uz', data: { name: `Smoke mavzu ${stamp}`, slug: `smoke-mavzu-${stamp}` } as never })
const org = await payload.create({ collection: 'organizations', locale: 'uz', data: { name: `Smoke bank ${stamp}`, slug: `smoke-bank-${stamp}`, type: 'bank' } as never })
const CBU = 'https://cbu.uz/uz/press_center/releases/smoke-stavka/'
// Yaxshi yangilik (SEO/GEO ≥ 9): birlamchi manba, matn ichida manba havolasi, lead, asosiy fikrlar, mavzu.
// `kind` — “sources” bosqichidagi maydon; u hali bo‘lmasa, rasmiy domen (cbu.uz) bo‘yicha birlamchi deb aniqlanadi.
const factClaim = { uz: 'Asosiy stavka yillik 14%', ru: 'Основная ставка 14% годовых', en: 'Policy rate at 14% a year' }
const factRow = (l: 'uz' | 'ru' | 'en', id?: string) => ({
  ...(id ? { id } : {}), claim: factClaim[l], claimType: 'fact', value: 14, unit: '%', period: '2026-12', sourceUrl: CBU, checkedAt: '2026-12-01', verified: true,
})
const base = {
  section: section.id, format: 'news', authors: [author.id], topics: [topic.id], organizations: [org.id],
  sources: [{ name: 'Markaziy bank', url: CBU, kind: 'primary', publishedAt: '2026-12-01' }],
  facts: [factRow('uz')],
}
/** Fakt matnini qolgan tillarda ham yozish (faktlar jadvali umumiy, matn til bo‘yicha). */
const localizeFacts = async (id: number) => {
  for (const l of ['ru', 'en'] as const) {
    const rowId = (await read(id, l, true)).facts?.[0]?.id
    await payload.update({ collection: 'articles', id, locale: l, draft: true, data: { facts: [factRow(l, rowId)] } as never, ...asUser(editor, {}) })
  }
}
const para = (children: unknown[]) => ({ type: 'paragraph', version: 1, direction: 'ltr', format: '', indent: 0, textFormat: 0, children })
const t = (text: string) => ({ type: 'text', version: 1, text, format: 0, detail: 0, mode: 'normal', style: '' })
const a = (text: string, url: string) => ({ type: 'link', version: 3, direction: 'ltr', format: '', indent: 0, fields: { linkType: 'custom', url, newTab: true }, children: [t(text)] })
const richBody = (l: 'uz' | 'ru' | 'en') => ({
  root: { type: 'root', version: 1, direction: 'ltr', format: '', indent: 0, children: {
    uz: [
      para([a('Markaziy bank', CBU), t(' boshqaruvi 1-dekabr kuni asosiy stavkani yillik 14% darajasida o‘zgarishsiz qoldirdi. Regulyator inflyatsiya kutilmalari hali yuqoriligini va pul-kredit sharoitlari qat’iy saqlanishini ta’kidladi.')]),
      para([t('Bu qaror bank kreditlari va depozitlari bo‘yicha foizlarga yaqin oylarda sezilarli o‘zgarish bo‘lmasligini anglatadi. Keyingi yig‘ilish yanvar oyida bo‘lib o‘tadi; unda yangi makroiqtisodiy prognoz ham e’lon qilinadi.')]),
      para([t('Tahlilchilar stavka pasayishi uchun inflyatsiyaning barqaror sekinlashuvi kerakligini aytmoqda. Qarzdorlar uchun bu oylik to‘lovlar hozircha avvalgidek qolishini bildiradi.')]),
    ],
    ru: [
      para([a('Центральный банк', CBU), t(' 1 декабря сохранил основную ставку на уровне 14% годовых. Регулятор отметил, что инфляционные ожидания остаются повышенными, а денежно-кредитные условия будут оставаться жёсткими.')]),
      para([t('Решение означает, что ставки по кредитам и депозитам банков в ближайшие месяцы заметно не изменятся. Следующее заседание пройдёт в январе; на нём также будет представлен новый макроэкономический прогноз.')]),
      para([t('Аналитики считают, что для снижения ставки нужно устойчивое замедление инфляции. Для заёмщиков это значит, что ежемесячные платежи пока останутся прежними.')]),
    ],
    en: [
      para([a('The Central Bank', CBU), t(' kept its policy rate unchanged at 14% a year on December 1. The regulator said inflation expectations remain elevated and that monetary conditions will stay tight for now.')]),
      para([t('The decision means bank lending and deposit rates are unlikely to change noticeably in the coming months. The next meeting takes place in January, when a new macroeconomic forecast will also be presented.')]),
      para([t('Analysts say a rate cut would need a sustained slowdown in inflation. For borrowers, this means monthly payments will stay the same for now.')]),
    ],
  }[l] },
})
const variant = (l: 'uz' | 'ru' | 'en', n = '') => ({
  title: { uz: `Markaziy bank asosiy stavkani 14% da saqladi ${stamp}${n}`, ru: `ЦБ сохранил основную ставку на уровне 14% ${stamp}${n}`, en: `Central bank holds policy rate at 14% ${stamp}${n}` }[l],
  lead: {
    uz: 'Markaziy bank asosiy stavkani yillik 14% darajasida qoldirdi: kredit va depozit foizlari yaqin oylarda sezilarli o‘zgarmasligi kutilmoqda.',
    ru: 'Центробанк оставил основную ставку на уровне 14% годовых: ставки по кредитам и депозитам в ближайшие месяцы заметно не изменятся.',
    en: 'The Central Bank left its policy rate at 14% a year, so loan and deposit rates are unlikely to change noticeably in the coming months.',
  }[l],
  keyPoints: {
    uz: [{ text: 'Asosiy stavka — yillik 14%.' }, { text: 'Kredit va depozit foizlari keskin o‘zgarmaydi.' }, { text: 'Keyingi yig‘ilish yanvarda.' }],
    ru: [{ text: 'Основная ставка — 14% годовых.' }, { text: 'Ставки по кредитам и депозитам резко не изменятся.' }, { text: 'Следующее заседание — в январе.' }],
    en: [{ text: 'The policy rate is 14% a year.' }, { text: 'Loan and deposit rates will not change sharply.' }, { text: 'The next meeting is in January.' }],
  }[l],
  body: richBody(l),
  // “sources” bosqichidagi maydon: hali bo‘lmasa, Payload uni e’tiborsiz qoldiradi.
  intent: { uz: 'Markaziy bank stavkani o‘zgartirdimi?', ru: 'Изменил ли ЦБ ставку?', en: 'Did the central bank change its rate?' }[l],
  seoDescription: {
    uz: `Markaziy bank asosiy stavkani 14% da saqladi: bu kredit va depozit foizlari uchun nimani anglatadi va keyingi qaror qachon (${stamp}${n}).`,
    ru: `ЦБ Узбекистана сохранил ставку 14%: что это значит для ставок по кредитам и депозитам и когда следующее решение (${stamp}${n}).`,
    en: `Uzbekistan’s central bank kept the policy rate at 14%: what it means for loan and deposit rates and when the next decision is due (${stamp}${n}).`,
  }[l],
  translationStatus: 'ready',
})
// Yupqa material: nashrga tayyorlik shartlari bajarilgan (lead, fikr, matn, manba), lekin SEO/GEO bali past.
const thinVariant = (n: string) => ({
  title: `Stavka ${stamp}${n}`,
  lead: 'Stavka saqlandi.',
  keyPoints: [{ text: 'Stavka saqlandi' }],
  body: lex('Markaziy bank stavkani saqladi.'),
  translationStatus: 'ready',
})
const thinBase = { section: section.id, format: 'news', authors: [author.id], sources: [{ name: 'Telegram', url: 'https://t.me/some_channel/1' }] }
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
await localizeFacts(full.id)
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

// ── 6. SEO/GEO Quality Gate (PLAN.md 12.2 qaror 1): ball, vazifalar, tahrirchi bahosi, jurnal ──
const gateAudits = async (article: number) =>
  (await payload.find({ collection: 'seo-geo-audits', where: { article: { equals: article } }, sort: '-createdAt', depth: 0, limit: 20 })).docs as Array<Record<string, any>>
{
  const s = (await read(full.id, 'uz', true)).readiness?.scores
  ok('Yaxshi material: har til uchun SEO va GEO ≥ 9 (readiness.scores)', ['uz', 'ru', 'en'].every((l) => s?.[l]?.seo >= 9 && s?.[l]?.geo >= 9), ['uz', 'ru', 'en'].map((l) => `${l}: ${s?.[l]?.seo}/${s?.[l]?.geo}`).join(', '))
  const rows = await gateAudits(full.id)
  ok('Yaxshi material: nashr urinishi jurnalda “pass” (har til)', ['uz', 'ru', 'en'].every((l) => rows.some((r) => r.locale === l && r.result === 'pass' && r.autoSeo >= 9 && r.autoGeo >= 9)))
}
const thinDoc = await payload.create({ collection: 'articles', locale: 'uz', draft: true, data: { ...thinBase, ...thinVariant(' T'), workflow: 'approved', publishException: { enabled: true, reason: 'Faqat o‘zbekcha: Quality Gate testi' } } as never, ...asUser(editor, {}) })
{
  const r = (await read(thinDoc.id, 'uz', true)).readiness
  ok('Yupqa material: ball past, aniq “Tuzatish:” vazifalari saqlandi', r?.scores?.uz?.seo < 9 && r?.scores?.uz?.geo < 9 && r.scores.uz.tasks.length > 3 && r.scores.uz.tasks.every((x: string) => x.startsWith('Tuzatish: ')), `SEO ${r?.scores?.uz?.seo}, GEO ${r?.scores?.uz?.geo}, ${r?.scores?.uz?.tasks?.length} vazifa`)
  ok('Yupqa material: readiness “Tuzatish kerak” (seoScore / geoScore)', r?.status === 'fix' && r.blocking.some((i: any) => i.code === 'seoScore') && r.blocking.some((i: any) => i.code === 'geoScore'))
}
await check('Yupqa material: nashr bloklanadi, xabar kamchilikli mezonlarni sanaydi', () =>
  payload.update({ collection: 'articles', id: thinDoc.id, locale: 'uz', data: { _status: 'published' } as never, ...asUser(editor, {}) }), /SEO bali .*\(kamida 9 kerak\): .*Qidiruv niyati.*GEO bali/)
{
  const row = (await gateAudits(thinDoc.id))[0]
  ok('Bloklangan urinish jurnalda: result=blocked, sabablar va vazifalar, kim', row?.result === 'blocked' && row.locale === 'uz' && row.trigger === 'manual' && row.reasons?.length > 0 && row.tasks?.length > 0 && row.user === editor.id && row.autoSeo < 9)
}
await check('Rejalashtirilgan nashr: ball 9 dan past → nashr qilinmaydi, sabab va jurnal', async () => {
  const job = await queue(thinDoc.id)
  if ((await read(thinDoc.id))._status === 'published') throw new Error('nashr qilindi')
  if (!job?.hasError) throw new Error('vazifa xatosiz tugadi')
  const f = (await audit('schedule_failed', thinDoc.id))[0]
  if (!f || !/SEO bali|GEO bali/.test(f.reason)) throw new Error(`audit-log: ${JSON.stringify(f?.reason)}`)
  const row = (await gateAudits(thinDoc.id))[0]
  if (row?.trigger !== 'scheduled' || row.result !== 'blocked') throw new Error(`seo-geo-audits: ${JSON.stringify(row)}`)
}, null)
await check('Muallif tahrirchi bahosini qo‘ya olmaydi', async () => {
  const own = await payload.create({ collection: 'articles', locale: 'uz', draft: true, data: { ...thinBase, ...thinVariant(' A') } as never, ...asUser(writer, {}) })
  await payload.update({ collection: 'articles', id: own.id, locale: 'uz', draft: true, data: { editorialReview: { seoScore: 10, geoScore: 10, notes: 'O‘zimga o‘zim baho qo‘ydim' } } as never, ...asUser(writer, {}) })
}, /faqat muharrir yoki admin/)
await check('Tahrirchi bahosi izohsiz — hisobga olinmaydi', () =>
  payload.update({ collection: 'articles', id: thinDoc.id, locale: 'uz', data: { _status: 'published', editorialReview: { seoScore: 9, geoScore: 9 } } as never, ...asUser(editor, {}) }), /izohsiz/)
await check('Tahrirchi ≥ 9 va izoh bilan — nashr qilinadi (override)', () =>
  payload.update({ collection: 'articles', id: thinDoc.id, locale: 'uz', data: { _status: 'published', editorialReview: { seoScore: 9, geoScore: 9.5, notes: 'Tezkor xabar: rasmiy e’lon tekshirildi, to‘liq matn keyin.' } } as never, ...asUser(editor, {}) }), null)
{
  const d = await read(thinDoc.id)
  ok('Tahrirchi bahosi alohida saqlandi: reviewedBy = muharrir, reviewedAt; avtomatik ball o‘zgarmadi', d._status === 'published' && d.editorialReview?.reviewedBy === editor.id && !!d.editorialReview?.reviewedAt && d.editorialReview.seoScore === 9 && d.readiness?.scores?.uz?.seo < 9)
  const row = (await gateAudits(thinDoc.id))[0]
  ok('Override jurnalda: result=override, avtomatik va tahrirchi ballari, izoh', row?.result === 'override' && row.editorSeo === 9 && row.editorGeo === 9.5 && row.autoSeo < 9 && /Tezkor xabar/.test(row.editorNotes ?? ''))
}
await check('Jiddiy faktik xato belgisi — tahrirchi bahosidan qat’i nazar bloklaydi', () =>
  payload.update({ collection: 'articles', id: thinDoc.id, locale: 'uz', data: { _status: 'published', editorialReview: { seoScore: 10, geoScore: 10, notes: 'Hammasi tekshirildi, lekin xato bor', majorIssue: true } } as never, ...asUser(editor, {}) }), /jiddiy faktik xato/)
await check('Muallif SEO/GEO jurnalini o‘qiy olmaydi; API orqali yozib bo‘lmaydi', async () => {
  let denied = 0
  await payload.find({ collection: 'seo-geo-audits', ...asUser(writer, {}) }).catch(() => denied++)
  await payload.create({ collection: 'seo-geo-audits', data: { result: 'pass', summary: 'soxta' } as never, ...asUser(admin, {}) }).catch(() => denied++)
  if (denied !== 2) throw new Error(`denied=${denied}`)
}, null)

// ── 7. Rollar va audit jurnali ruxsatlari ──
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
const ids = [draft.id, full.id, notReady.id, thinDoc.id]
await payload.delete({ collection: 'seo-geo-audits', where: { or: [{ article: { in: ids } }, { summary: { contains: String(stamp) } }] } })
await payload.delete({ collection: 'audit-log', where: { or: [{ article: { in: ids } }, { targetUser: { equals: writer.id } }] } })
await payload.delete({ collection: 'payload-jobs', where: { 'input.doc.value': { in: ids.map(String) } } }).catch(() => null)
await payload.delete({ collection: 'articles', where: { id: { in: ids } } })
await payload.delete({ collection: 'articles', where: { title: { contains: String(stamp) } } })
await payload.delete({ collection: 'redirects', where: { or: [{ to: { contains: String(stamp) } }, { from: { contains: String(stamp) } }] } })
await payload.delete({ collection: 'users', where: { email: { contains: String(stamp) } } })
await payload.delete({ collection: 'topics', where: { id: { equals: topic.id } } })
await payload.delete({ collection: 'organizations', where: { id: { equals: org.id } } })

console.log(failed ? `\n${failed} ta tekshiruv muvaffaqiyatsiz` : '\nHammasi o‘tdi')
process.exit(failed ? 1 : 0)
