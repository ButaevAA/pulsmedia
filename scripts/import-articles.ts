/**
 * Tahririy materiallarni CMS’ga import qilish (idempotent): content/articles/<kalit>/ papkalari yoki ularning JSON bundle’i.
 * Format va ish tartibi: content/articles/README.md.
 *
 * Material odatdagi tahririy oqimdan o‘tadi (fixture emas): nashrga tayyorlik, uch til qoidasi va SEO/GEO Quality Gate
 * (har til ≥ 9) serverdagi hook’larda tekshiriladi. Gate o‘tmasa — material draft bo‘lib qoladi va sabablar chiqariladi.
 *
 * Lokal:       pnpm -s import:articles content/articles [publish] [as=email] [only=kalit1,kalit2]
 * Bundle:      pnpm -s import:articles content/articles bundle > bundle.json
 * Production:  docker compose … exec -T app node import-articles.mjs - publish as=email < bundle.json
 *
 * Standart rejim — faqat draft (nashr qilmaydi) va har til bo‘yicha natija. `publish` — Tasdiqlangan + nashr.
 */
import { readFileSync } from 'node:fs'

import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { getPayload, type Payload } from 'payload'

import config from '../src/payload.config'
import { LOCALES, readContentDir, type Bundle, type BundleArticle, type Lang } from './article-content'

// Parametrlar: `publish`, `bundle`, `as=email`, `only=k1,k2` (yoki `--publish`, `--as email`).
// `payload run` `--…` bayroqlarini olib tashlaydi, shuning uchun lokal ishga tushirishda `kalit=qiymat` shakli ishlatiladi.
const argv = process.argv.slice(2)
const opts = new Map<string, string>()
const positional: string[] = []
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]
  const kv = /^(?:--)?(publish|bundle|as|only)(?:=(.*))?$/.exec(a)
  if (!kv) positional.push(a)
  else if (kv[2] !== undefined) opts.set(kv[1], kv[2])
  else if ((kv[1] === 'as' || kv[1] === 'only') && a.startsWith('--')) opts.set(kv[1], argv[++i] ?? '')
  else opts.set(kv[1], '1')
}
const flag = (name: string) => opts.has(name)
const opt = (name: string) => opts.get(name)
const input = positional[0] ?? 'content/articles'
const only = opt('only')?.split(',').map((s) => s.trim()).filter(Boolean)

function loadBundle(): Bundle {
  if (input === '-') return JSON.parse(readFileSync(0, 'utf8')) as Bundle
  if (input.endsWith('.json')) return JSON.parse(readFileSync(input, 'utf8')) as Bundle
  return readContentDir(input, only)
}

const bundle = loadBundle()
if (flag('bundle')) {
  process.stdout.write(JSON.stringify(bundle))
  process.exit(0)
}
const articles = only?.length ? bundle.articles.filter((a) => only.includes(a.key)) : bundle.articles
if (!articles.length) {
  console.error('Import uchun material topilmadi.')
  process.exit(1)
}

const payload: Payload = await getPayload({ config })
const editorConfig = await editorConfigFactory.default({ config: payload.config })

type User = { id: number | string; role?: string; email?: string; collection?: string }
let user: User | null = null
const asEmail = opt('as')
if (asEmail) {
  const u = await payload.find({ collection: 'users', where: { email: { equals: asEmail.toLowerCase() } }, limit: 1, depth: 0 })
  if (!u.docs[0]) throw new Error(`Foydalanuvchi topilmadi: ${asEmail}`)
  user = { ...(u.docs[0] as unknown as User), collection: 'users' }
  if (user.role !== 'admin' && user.role !== 'editor') throw new Error(`${asEmail}: nashr uchun muharrir yoki admin kerak (rol: ${user.role})`)
} else if (flag('publish')) {
  console.warn('Ogohlantirish: as=email berilmadi — “Nashrga tasdiqlagan” maydoni bo‘sh qoladi. Muharrir email’ini bering.')
}
const as = user ? { user: user as never } : {}

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number | string }).id : (v as number | string))

async function bySlug(collection: 'sections' | 'topics' | 'authors' | 'organizations', field: string, value: string, locale: Lang = 'uz') {
  const r = await payload.find({ collection, where: { [field]: { equals: value } } as never, limit: 1, depth: 0, locale })
  return r.docs[0] ?? null
}

async function ensureOrganization(o: NonNullable<BundleArticle['meta']['organizations']>[number]) {
  const found = await bySlug('organizations', 'slug', o.slug)
  if (found) return found.id
  if (!o.name?.uz || !o.type) throw new Error(`Tashkilot topilmadi va yaratish uchun name.uz / type yo‘q: ${o.slug}`)
  const doc = await payload.create({
    collection: 'organizations',
    locale: 'uz',
    data: { slug: o.slug, name: o.name.uz, type: o.type, website: o.website, aliases: (o.aliases ?? []).map((value) => ({ value })) } as never,
  })
  for (const l of ['ru', 'en'] as const) if (o.name[l]) await payload.update({ collection: 'organizations', id: doc.id, locale: l, data: { name: o.name[l] } as never })
  console.log(`  + tashkilot: ${o.slug}`)
  return doc.id
}

async function ensureCover(a: BundleArticle) {
  const c = a.meta.cover
  if (!c || !a.cover) return undefined
  const existing = await payload.find({ collection: 'media', where: { filename: { like: `${a.cover.name.replace(/\.[^.]+$/, '')}.` } }, limit: 1, depth: 0 })
  const data = { alt: c.alt.uz, caption: c.caption?.uz, credit: c.credit, rights: c.rights ?? 'own', isAIIllustration: !!c.isAIIllustration }
  const doc = existing.docs[0]
    ? await payload.update({ collection: 'media', id: existing.docs[0].id, locale: 'uz', data: data as never })
    : await payload.create({
        collection: 'media',
        locale: 'uz',
        data: data as never,
        file: { data: Buffer.from(a.cover.base64, 'base64'), mimetype: a.cover.mimetype, name: a.cover.name, size: Buffer.byteLength(a.cover.base64, 'base64') },
      })
  for (const l of ['ru', 'en'] as const) {
    if (c.alt[l]) await payload.update({ collection: 'media', id: doc.id, locale: l, data: { alt: c.alt[l], caption: c.caption?.[l] } as never })
  }
  return doc.id
}

type Readiness = {
  status?: string
  blocking?: Array<{ locale?: string; message: string }>
  warnings?: Array<{ locale?: string; message: string }>
  scores?: Record<string, { seo: number; geo: number; tasks: string[] }>
  publishLocales?: string[]
}

function report(key: string, r: Readiness | undefined, status: string) {
  console.log(`\n■ ${key}: ${status}; tayyorlik: ${r?.status ?? '—'}; nashr tillari: ${(r?.publishLocales ?? []).join(', ').toUpperCase() || '—'}`)
  for (const [l, s] of Object.entries(r?.scores ?? {})) {
    console.log(`  ${l.toUpperCase()}: SEO ${s.seo} · GEO ${s.geo}`)
    for (const t of s.tasks) console.log(`      ${t}`)
  }
  for (const i of r?.blocking ?? []) console.log(`  ✗ ${i.locale ? `[${i.locale.toUpperCase()}] ` : ''}${i.message}`)
  for (const i of r?.warnings ?? []) console.log(`  ! ${i.locale ? `[${i.locale.toUpperCase()}] ` : ''}${i.message}`)
}

const imported = new Map<string, number | string>()
let failed = 0

for (const a of articles) {
  const m = a.meta
  const section = await bySlug('sections', 'key', m.section)
  if (!section) throw new Error(`${a.key}: bo‘lim topilmadi: ${m.section} (avval seed.mjs)`)
  const topics = []
  for (const t of m.topics ?? []) {
    const d = await bySlug('topics', 'slug', t)
    if (!d) throw new Error(`${a.key}: mavzu topilmadi: ${t}`)
    topics.push(d.id)
  }
  const authors = []
  for (const s of m.authors) {
    const d = await bySlug('authors', 'slug', s)
    if (!d) throw new Error(`${a.key}: muallif topilmadi: ${s}`)
    authors.push(d.id)
  }
  const editor = m.editor ? (await bySlug('authors', 'slug', m.editor))?.id : undefined
  const orgIds = new Map<string, number | string>()
  for (const o of m.organizations ?? []) orgIds.set(o.slug, await ensureOrganization(o))
  const targetSlugs = m.targetEntities?.length ? m.targetEntities : [...orgIds.keys()].slice(0, 1)
  const cover = await ensureCover(a)

  const shared = {
    section: section.id,
    format: m.format,
    rubric: m.rubric,
    topics,
    authors,
    editor,
    organizations: [...orgIds.values()],
    targetEntities: targetSlugs.map((s) => orgIds.get(s)).filter(Boolean),
    relatedEntities: [...orgIds.entries()].filter(([s]) => !targetSlugs.includes(s)).map(([, id]) => id),
    geoCoverage: m.geoCoverage ?? 'uzbekistan',
    cover,
    isPremium: !!m.isPremium,
    dateOnly: !!m.dateOnly,
    sources: m.sources.map((s) => ({ name: s.name, url: s.url, kind: s.kind, publishedAt: s.publishedAt, checkedAt: s.checkedAt })),
    publishException: m.publishException ? { enabled: true, reason: m.publishException } : { enabled: false, reason: null },
  }

  // Mavjud material: uz slug bo‘yicha (draft ham).
  const uzSlug = a.variants.uz!.slug
  const found = await payload.find({ collection: 'articles', locale: 'uz', draft: true, depth: 0, limit: 1, where: { slug: { equals: uzSlug } } })
  let id = found.docs[0]?.id
  const wasPublished = found.docs[0]?._status === 'published'

  try {
    for (const l of LOCALES) {
      const v = a.variants[l]
      if (!v) continue
      const body = convertMarkdownToLexical({ editorConfig, markdown: v.body })
      // Faktlar massivi umumiy, fakt matni (claim) har tilda: oldingi qatorlar id’si bilan yangilanadi.
      const prev = id ? ((await payload.findByID({ collection: 'articles', id, locale: l, draft: true, depth: 0 })) as { facts?: Array<{ id: string }> }).facts : undefined
      const facts = (m.facts ?? []).map((f, i) => ({ ...f, claim: f.claim[l] ?? f.claim.uz, id: prev?.[i]?.id }))
      const data = {
        ...shared,
        facts,
        title: v.title,
        slug: v.slug,
        lead: v.lead,
        keyPoints: v.keyPoints.map((text) => ({ text })),
        body,
        seoTitle: v.seoTitle,
        seoDescription: v.seoDescription,
        ogTitle: v.ogTitle,
        ogDescription: v.ogDescription,
        intent: v.intent,
        correctionNote: v.correctionNote,
        translationStatus: 'ready',
        ...(m.publishedAt ? { publishedAt: m.publishedAt } : {}),
      }
      if (!id) {
        const doc = await payload.create({ collection: 'articles', locale: l, draft: true, data: { ...data, workflow: 'draft', _status: 'draft' } as never, ...as })
        id = doc.id
      } else {
        await payload.update({ collection: 'articles', id, locale: l, draft: !wasPublished, data: data as never, ...as })
      }
    }
    imported.set(a.key, id!)

    if (flag('publish')) {
      await payload.update({ collection: 'articles', id: id!, locale: 'uz', data: { workflow: 'approved', _status: 'published' } as never, ...as })
    }
    const doc = (await payload.findByID({ collection: 'articles', id: id!, locale: 'uz', draft: true, depth: 0 })) as { readiness?: Readiness; _status?: string }
    report(a.key, doc.readiness, doc._status === 'published' ? 'NASHR QILINGAN' : 'draft')
  } catch (e) {
    failed++
    const doc = id ? ((await payload.findByID({ collection: 'articles', id, locale: 'uz', draft: true, depth: 0 }).catch(() => null)) as { readiness?: Readiness } | null) : null
    report(a.key, doc?.readiness, 'XATO')
    console.log(`  ✗ ${(e as Error).message}`)
  }
}

// “O‘qishni davom ettiring”: shu importdagi boshqa materiallar (kalit bo‘yicha).
for (const a of articles) {
  const rel = (a.meta.related ?? []).filter((r) => imported.has(r.key))
  const id = imported.get(a.key)
  if (!id || !rel.length) continue
  const doc = (await payload.findByID({ collection: 'articles', id, locale: 'uz', draft: true, depth: 0 })) as { _status?: string; related?: Array<{ id: string }> }
  for (const l of LOCALES) {
    const cur = (await payload.findByID({ collection: 'articles', id, locale: l, draft: true, depth: 0 })) as { related?: Array<{ id: string }> }
    await payload.update({
      collection: 'articles',
      id,
      locale: l,
      draft: doc._status !== 'published',
      data: { related: rel.map((r, i) => ({ id: cur.related?.[i]?.id, article: idOf(imported.get(r.key)), reason: r.reason?.[l] ?? r.reason?.uz })) } as never,
      ...as,
    })
  }
}

console.log(`\nImport: ${imported.size} ta material${flag('publish') ? ' (nashr rejimi)' : ' (draft rejimi)'}; xato: ${failed}.`)
process.exit(failed ? 1 : 0)
