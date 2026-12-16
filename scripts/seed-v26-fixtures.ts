/**
 * V26 namunaviy materiallarini lokal/test bazaga yuklaydi (idempotent).
 * Maqsad: sahifalarni V26 bilan piksel darajasida taqqoslash (tests/visual).
 * Ishlab chiqarish bazasida ishlatilmaydi: materiallar faqat UZ va “namuna” istisnosi bilan.
 * Ishga tushirish: pnpm seed && pnpm seed:v26
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'

import { slugify } from '../src/lib/slugify'
import { createDatasetVersion } from '../src/lib/dataset-versions'
import { findOrCreateSource } from '../src/lib/source-refs'
import config from '../src/payload.config'

type V26Article = {
  id: string
  documentIds?: string[]
  slug?: string
  cat: string
  genre: string
  title: string
  desc: string
  body: string[]
  keypoints?: string[]
  topics: string[]
  imageKey?: string
  visual?: string
  time?: string
  publishedAt: string
  author?: string
  entity?: string
  premium?: boolean
  sourceName?: string
  sourceUrl?: string
  sourceDateOnly?: boolean
  sources?: Array<{ name?: string; issuer?: string; title?: string; url?: string; href?: string }>
  revisions?: Array<{ at: string; kind: string; text: string }>
}
type V26Data = {
  articles: V26Article[]
  topics: Record<string, { name: string; desc?: string; dossier?: { summary?: string; imageKey?: string } }>
  home: { hero: string; latest: string[]; editors: string[]; analysis: string[]; practical: string[] }
  companies: Record<string, { name: string; desc?: string; articles: string[] }>
  curated: Record<string, Array<[string, string]>>
  entities: Record<string, { name: string; type: string; description: string; topics: string[]; aliases?: string[]; isReal?: boolean; productIds: string[]; documentIds: string[]; datasetIds: string[] }>
  products: Record<string, { name: string; entity: string; type: string; desc: string; date: string; topics: string[]; conditions: [string, string][]; docId?: string; articleIds?: string[] }>
  documents: Record<string, { title: string; date: string; status: string; type?: string; entity?: string; sections?: Array<{ id: string; title: string; text: string }> }>
  datasets: Record<
    string,
    {
      id: string
      name: string
      description: string
      unit: string
      currency: string | null
      periodType: string
      standard: string
      years: string[]
      updatedAt: string
      docId?: string
      series: Array<{ entity: string; values: number[]; color: string }>
      articleIds: string[]
      method: string
    }
  >
  editions: Array<{ id: string; date: string; kind: 'morning' | 'evening'; publishedAt: string; items: Array<{ articleId: string; title: string; summary: string; context: string }> }>
  glossary: Record<string, string>
}

const dirname = path.dirname(fileURLToPath(import.meta.url))
const data = JSON.parse(readFileSync(path.resolve(dirname, '../tests/fixtures/v26-data.json'), 'utf8')) as V26Data
const payload = await getPayload({ config })

const SECTION_BY_CAT: Record<string, string> = { Banklar: 'banks', Fintex: 'fintech', 'To‘lovlar': 'payments', Iqtisodiyot: 'economy' }
const FORMAT_BY_GENRE: Record<string, string> = { Yangilik: 'news', Tahlil: 'analysis', 'Amaliy izoh': 'explainer' }
/** V26 mavzu kalitlari → asosiy seed’dagi mavzu sluglari (yo‘q bo‘lsa yaratiladi). */
const TOPIC_SLUG: Record<string, string> = {
  digital: 'raqamli-banking',
  islamic: 'islomiy-moliya',
  bnpl: 'bnpl-va-nasiya',
  ai: 'moliyaviy-ai',
  payments: 'tolovlar',
  economics: 'iqtisodiyot',
  data: 'banklar-raqamlarda',
  ux: 'mahsulot-tajribasi',
}

const ORG_TYPE: Record<string, string> = { cbu: 'regulator', ziina: 'fintech', truelayer: 'fintech', lloyds: 'international', papa: 'international', xalq: 'bank', octo: 'bank', uzcard: 'payments', humo: 'payments', apple: 'international' }

const one = async <T>(p: Promise<{ docs: T[] }>) => (await p).docs[0]

// Bo‘limlar va mualliflar asosiy seed’dan.
const sections: Record<string, number> = {}
for (const [cat, key] of Object.entries(SECTION_BY_CAT)) {
  const s = await one(payload.find({ collection: 'sections', where: { key: { equals: key } }, limit: 1, depth: 0 }))
  if (!s) throw new Error(`Bo‘lim topilmadi: ${key}. Avval “pnpm seed” ni ishga tushiring.`)
  sections[cat] = s.id
}
const editorial = await one(payload.find({ collection: 'authors', where: { slug: { equals: 'puls-tahririyati' } }, limit: 1, depth: 0 }))
const founder = await one(payload.find({ collection: 'authors', where: { slug: { equals: 'abdulla-butaev' } }, limit: 1, depth: 0 }))
if (!editorial || !founder) throw new Error('Mualliflar topilmadi. Avval “pnpm seed” ni ishga tushiring.')

// Muqovalar: har bir V26 rasm kaliti uchun bitta Media (materiallar va dossyelar).
const media: Record<string, number> = {}
async function mediaFor(key: string) {
  if (media[key]) return media[key]
  const filename = `cover-${key}.webp`
  const found = await one(payload.find({ collection: 'media', where: { filename: { equals: filename } }, limit: 1, depth: 0 }))
  media[key] = found
    ? found.id
    : (
        await payload.create({
          collection: 'media',
          locale: 'uz',
          data: { alt: 'Konseptual tahririy tasvir', caption: 'AI yordamida yaratilgan illustratsiya', isAIIllustration: true, rights: 'own' } as never,
          filePath: path.resolve(dirname, '../public/assets/v26', filename),
        })
      ).id
  return media[key]
}
for (const key of new Set(data.articles.map((a) => a.imageKey).filter(Boolean) as string[])) await mediaFor(key)

// Mavzular.
const topics: Record<string, number> = {}
for (const [index, [key, t]] of Object.entries(data.topics).entries()) {
  const slug = TOPIC_SLUG[key] ?? key
  const found = await one(payload.find({ collection: 'topics', locale: 'uz', where: { slug: { equals: slug } }, limit: 1, depth: 0 }))
  // order — V26 #/topics dagi tartib (Object.entries(T)).
  const extra = { description: t.desc, dossierSummary: t.dossier?.summary, cover: t.dossier?.imageKey ? await mediaFor(t.dossier.imageKey) : undefined, order: index }
  topics[key] = found
    ? (await payload.update({ collection: 'topics', id: found.id, locale: 'uz', data: extra as never })).id
    : (await payload.create({ collection: 'topics', locale: 'uz', data: { slug, name: t.name, ...extra } as never })).id
}

// Tashkilotlar (V26 P18_COMPANIES).
const organizations: Record<string, number> = {}
for (const [key, c] of Object.entries(data.companies)) {
  const found = await one(payload.find({ collection: 'organizations', where: { slug: { equals: key } }, limit: 1, depth: 0 }))
  organizations[key] = found ? found.id : (await payload.create({ collection: 'organizations', locale: 'uz', data: { slug: key, name: c.name, type: ORG_TYPE[key] ?? 'international' } as never })).id
}

// Namuna tashkilot (V26 D.entities → #/bank/:id). Yakuniy DOM’da “Namuna” so‘zi olib tashlangan (V26 p-yamoqlari).
// Faqat bank-a: V26 da mavzu va maqola teglari faqat P18_COMPANIES dan olinadi; boshqa namunalar ulansa,
// ular V26 da yo‘q teglarni (masalan, Islomiy moliya dossyesida “Bank B”) keltirib chiqaradi.
const SEEDED_ENTITIES = ['bank-a']
const ENTITY_TYPE: Record<string, string> = { Bank: 'bank', 'To‘lov servisi': 'payments' }
const unsample = (t: string) => t.replace(/^Namuna /, '').replace(/ namuna /g, ' ')
const entityOrgs: Record<string, number> = {}
for (const [key, e] of Object.entries(data.entities)) {
  if (e.isReal || !SEEDED_ENTITIES.includes(key)) continue
  const found = await one(payload.find({ collection: 'organizations', where: { slug: { equals: key } }, limit: 1, depth: 0 }))
  const base = { name: unsample(e.name), description: unsample(e.description), type: ENTITY_TYPE[e.type] ?? 'bank', aliases: (e.aliases ?? []).map((value) => ({ value })) }
  entityOrgs[key] = found
    ? (await payload.update({ collection: 'organizations', id: found.id, locale: 'uz', data: base as never })).id
    : (await payload.create({ collection: 'organizations', locale: 'uz', data: { slug: key, ...base } as never })).id
}
// P18 kompaniyalari uchun qisqa tavsif (bo‘sh bo‘lsa).
for (const [key, c] of Object.entries(data.companies)) {
  const org = await payload.findByID({ collection: 'organizations', id: organizations[key], locale: 'uz', depth: 0 })
  if (!org.description && c.desc) await payload.update({ collection: 'organizations', id: org.id, locale: 'uz', data: { description: c.desc } as never })
}

// Bilimlar bazasi (PR 9): faqat V26 fixture’dagi haqiqiy ma’lumot — D.entities['source-cbu'] (isReal, url, “O‘zbekiston Respublikasi
// Markaziy banki”) → cbu tashkiloti: rasmiy sayt, davlat va shu saytdagi manbalar. Litsenziya, egalik, identifikatorlar — noma’lum (bo‘sh).
// Faqat bo‘sh maydonlar to‘ldiriladi (muharrir kiritgani ustidan yozilmaydi).
{
  const real = (data.entities as Record<string, { isReal?: boolean; url?: string }>)['source-cbu']
  const cbuId = organizations.cbu
  if (real?.isReal && real.url && cbuId) {
    const org = (await payload.findByID({ collection: 'organizations', id: cbuId, locale: 'uz', depth: 0 })) as unknown as { website?: string; country?: string; sources?: unknown[] }
    const host = new URL(real.url).host
    const own = await payload.find({ collection: 'sources', where: { url: { like: `https://${host}/` } }, depth: 0, limit: 100, pagination: false })
    const patch: Record<string, unknown> = {}
    if (!org.website) patch.website = real.url
    if (!org.country) patch.country = 'UZ'
    if (!org.sources?.length && own.docs.length) patch.sources = own.docs.map((s) => s.id)
    if (Object.keys(patch).length) await payload.update({ collection: 'organizations', id: cbuId, locale: 'uz', data: patch as never })
  }
}

// Matn: V26 p12body qoidasi — manba nomi birinchi uchragan joyda havola bo‘ladi.
const text = (t: string) => ({ type: 'text', version: 1, text: t, format: 0, detail: 0, mode: 'normal', style: '' })
const link = (t: string, url: string) => ({
  type: 'link',
  version: 3,
  direction: 'ltr',
  format: '',
  indent: 0,
  fields: { linkType: 'custom', url, newTab: true },
  children: [text(t)],
})
function sourceOf(a: V26Article) {
  if (a.sourceName && a.sourceUrl && /^https?:/i.test(a.sourceUrl)) return { name: a.sourceName, url: a.sourceUrl }
  const s = (a.sources ?? []).find((x) => /^https?:/i.test(x.url ?? x.href ?? ''))
  return s ? { name: (s.name ?? s.issuer ?? s.title) as string, url: (s.url ?? s.href) as string } : null
}
function bodyOf(a: V26Article) {
  const source = sourceOf(a)
  let attributed = false
  const children = a.body.map((p, index) => {
    let nodes: unknown[] = [text(p)]
    if (source && !attributed) {
      const pos = p.toLocaleLowerCase().indexOf(source.name.toLocaleLowerCase())
      if (pos >= 0) {
        nodes = [text(p.slice(0, pos)), link(p.slice(pos, pos + source.name.length), source.url), text(p.slice(pos + source.name.length))].filter(
          (n) => (n as { type: string; text?: string }).type !== 'text' || (n as { text: string }).text,
        )
        attributed = true
      } else if (index === 0) {
        nodes = [text(`${p} Bu haqda `), link(source.name, source.url), text(' xabar berdi.')]
        attributed = true
      }
    }
    return { type: 'paragraph', version: 1, direction: 'ltr', format: '', indent: 0, textFormat: 0, children: nodes }
  })
  return { root: { type: 'root', version: 1, direction: 'ltr', format: '', indent: 0, children } }
}

/** V26 revisions: birinchi yozuv — nashr, keyingilari — aniqlashtirish (V26 corrections ro‘yxati shundan). */
function correctionOf(a: V26Article) {
  const last = a.revisions && a.revisions.length > 1 ? a.revisions.at(-1) : undefined
  return last ? { correctionNote: last.text, contentUpdatedAt: last.at } : null
}

const ids: Record<string, number> = {}
for (const a of data.articles) {
  const slug = a.slug ?? a.id
  const source = sourceOf(a)
  // Manbalar jadvali (PR 8): migratsiya va material hook’i bilan bir xil qoida — URL bo‘yicha topiladi yoki yaratiladi.
  const sourceRef = source ? await findOrCreateSource(payload, source) : null
  const doc = {
    title: a.title,
    slug,
    lead: a.desc,
    keyPoints: (a.keypoints?.length ? a.keypoints : [a.desc]).map((t) => ({ text: t })),
    body: bodyOf(a),
    cover: a.imageKey ? media[a.imageKey] : undefined,
    section: sections[a.cat],
    format: FORMAT_BY_GENRE[a.genre] ?? 'news',
    topics: a.topics.map((t) => topics[t]).filter(Boolean),
    organizations: Object.entries(data.companies)
      .filter(([, c]) => c.articles.includes(a.id))
      .map(([k]) => organizations[k])
      .concat(a.entity && entityOrgs[a.entity] ? [entityOrgs[a.entity]] : []),
    authors: [a.author === 'founder' ? founder.id : editorial.id],
    sources: source ? [{ name: source.name, url: source.url, ref: sourceRef?.id, kind: sourceRef?.kind }] : [],
    isPremium: !!a.premium,
    publishedAt: a.publishedAt,
    dateOnly: !!a.sourceDateOnly || a.publishedAt.length === 10,
    readingTimeOverride: Number.parseInt(a.time ?? '', 10) || undefined,
    translationStatus: 'ready',
    // Tuzatishlar sahifasi (V26 #/corrections): oxirgi “Aniqlashtirish” yozuvi → tuzatish izohi va mazmunli yangilanish sanasi.
    ...(correctionOf(a) ?? {}),
    publishException: { enabled: true, reason: 'V26 namunaviy materiali: faqat o‘zbekcha (test bazasi).' },
    _status: 'published',
  }
  const found = await one(payload.find({ collection: 'articles', locale: 'uz', where: { slug: { equals: slug } }, limit: 1, depth: 0, draft: true }))
  const saved = found
    ? await payload.update({ collection: 'articles', id: found.id, locale: 'uz', data: doc as never, context: { fixture: true } })
    : await payload.create({ collection: 'articles', locale: 'uz', data: doc as never, context: { fixture: true } })
  ids[a.id] = saved.id
}

// Qo‘lda tanlangan tavsiyalar (V26 P18_CURATED).
for (const [id, list] of Object.entries(data.curated)) {
  if (!ids[id]) continue
  const related = list.filter(([target]) => ids[target]).map(([target, reason]) => ({ article: ids[target], reason }))
  await payload.update({ collection: 'articles', id: ids[id], locale: 'uz', data: { related, _status: 'published' } as never, context: { fixture: true } })
}

// Namuna tashkilot profili: mavzular, mahsulotlar, raqamlar, hujjatlar (V26 bank() → overview/products/data/documents).
for (const [key, id] of Object.entries(entityOrgs)) {
  const e = data.entities[key]
  await payload.update({
    collection: 'organizations',
    id,
    locale: 'uz',
    data: {
      profileUpdatedAt: '2026-11-28T12:00:00+05:00',
      topics: e.topics.map((t) => topics[t]).filter(Boolean),
      products: e.productIds
        .map((pid) => data.products[pid])
        .filter(Boolean)
        .map((x) => ({ name: x.name, category: x.type, description: x.desc, article: x.articleIds?.map((aid) => ids[aid]).find(Boolean) })),
      datasets: e.datasetIds
        .map((did) => [did, data.datasets[did]] as const)
        .filter(([, x]) => x)
        .map(([did, x]) => ({ name: x.name, meta: `${x.unit} · ${x.years[0]}–${x.years.at(-1)}`, datasetKey: did })),
      documents: e.documentIds
        .map((did) => data.documents[did])
        .filter(Boolean)
        .map((x) => ({ title: x.title, date: `${x.date}T12:00:00+05:00`, status: x.status })),
    } as never,
  })
}

// Moliyaviy mahsulotlar (V26 D.products → #/product/:id): slug — V26 ID, shartlar V26 conditions matni bilan
// (raqam taxmin qilinmaydi: value bo‘sh, matn valueText’da), amal qilish sanasi — V26 p.date.
// Migratsiya (kb_products) eski massivdan avval ko‘chirgan yozuv bo‘lsa (shu provayder, shu nom), o‘sha yangilanadi.
const PRODUCT_TYPE: Record<string, string> = { 'business-account': 'account', nasiya: 'bnpl', 'merchant-pay': 'payment' }
let productCount = 0
for (const [key, x] of Object.entries(data.products)) {
  const provider = entityOrgs[x.entity]
  if (!provider) continue
  const doc = {
    slug: key,
    name: x.name,
    provider,
    productType: PRODUCT_TYPE[key] ?? 'other',
    categoryLabel: x.type,
    description: x.desc,
    article: x.articleIds?.map((aid) => ids[aid]).find(Boolean) ?? null,
    relatedArticles: (x.articleIds ?? []).map((aid) => ids[aid]).filter(Boolean),
    topics: x.topics.map((t) => topics[t]).filter(Boolean),
    terms: x.conditions.map(([label, valueText]) => ({ label, value: null, valueText, effectiveFrom: `${x.date}T12:00:00+05:00` })),
    _status: 'published',
  }
  const found =
    (await one(payload.find({ collection: 'financial-products', where: { slug: { equals: key } }, limit: 1, depth: 0, draft: true }))) ??
    (await one(payload.find({ collection: 'financial-products', locale: 'uz', where: { and: [{ provider: { equals: provider } }, { name: { equals: x.name } }] }, limit: 1, depth: 0, draft: true })))
  // Mavjud shart qatorlari ID’lari saqlanadi (lokal matnlar yo‘qolmasin).
  if (found) doc.terms.forEach((row, i) => Object.assign(row, found.terms?.[i]?.id ? { id: found.terms[i]!.id } : {}))
  if (found) await payload.update({ collection: 'financial-products', id: found.id, locale: 'uz', data: doc as never })
  else await payload.create({ collection: 'financial-products', locale: 'uz', data: doc as never })
  productCount++
}

// Hujjatlar va regulyatsiya (V26 D.documents → #/document/:id). Slug nomdan — eski tashkilot qatoridan ko‘chirilgan
// (kb_regs migratsiyasi) yozuv bilan bir xil, shuning uchun mavjudi yangilanadi. Namuna: ichki hujjat, holati noma’lum.
let regulations = 0
for (const [did, x] of Object.entries(data.documents)) {
  const orgId = x.entity ? entityOrgs[x.entity] : undefined
  if (!orgId) continue
  const slug = slugify(x.title)
  const doc = {
    title: x.title,
    slug,
    docType: 'internal',
    typeText: x.type ?? null,
    status: 'unknown',
    statusText: x.status,
    issuer: orgId,
    publishedAt: `${x.date}T12:00:00+05:00`,
    sections: (x.sections ?? []).map((sec) => ({ anchor: sec.id, title: sec.title, text: sec.text })),
    relatedArticles: data.articles.filter((a) => a.documentIds?.includes(did) && ids[a.id]).map((a) => ids[a.id]),
    _status: 'published',
  }
  const found = await one(payload.find({ collection: 'regulations', where: { slug: { equals: slug } }, limit: 1, depth: 0, draft: true }))
  // Mavjud bo‘lim ID’lari saqlanadi (lokal matnlar yozilishi uchun, dayjest bandlaridagi kabi).
  if (found) doc.sections.forEach((sec, i) => Object.assign(sec, found.sections?.[i]?.id ? { id: found.sections[i]!.id } : {}))
  if (found) await payload.update({ collection: 'regulations', id: found.id, locale: 'uz', data: doc as never })
  else await payload.create({ collection: 'regulations', locale: 'uz', data: doc as never })
  regulations++
}

// Mavzu dossyesi (V26 p18Hub → p18Pool): arxiv qaydlari (archive-*) mavzu sahifasida ko‘rinmaydi.
for (const [key, id] of Object.entries(topics)) {
  const excludedArticles = data.articles.filter((a) => a.id.startsWith('archive-') && a.topics.includes(key) && ids[a.id]).map((a) => ids[a.id])
  await payload.update({ collection: 'topics', id, locale: 'uz', data: { excludedArticles } as never })
}

// Muallif profili (V26 author → p18Pool): arxiv qaydlari (archive-*) profilda ham ko‘rinmaydi.
for (const [key, author] of [['editorial', editorial], ['founder', founder]] as const) {
  const excludedArticles = data.articles.filter((a) => a.id.startsWith('archive-') && (a.author === 'founder' ? 'founder' : 'editorial') === key && ids[a.id]).map((a) => ids[a.id])
  await payload.update({ collection: 'authors', id: author.id, locale: 'uz', data: { excludedArticles } as never })
}

// Dayjest nashrlari (V26 D.editions): Tongi va Kechki Puls, har biri sanaga bog‘langan.
let editions = 0
for (const e of data.editions) {
  const doc = {
    kind: e.kind,
    date: e.date,
    publishedAt: e.publishedAt,
    items: e.items.filter((i) => ids[i.articleId]).map((i) => ({ article: ids[i.articleId], title: i.title, summary: i.summary, context: i.context })),
    translationStatus: 'ready',
    publishException: { enabled: true, reason: 'V26 namunaviy nashri: faqat o‘zbekcha (test bazasi).' },
    _status: 'published',
  }
  const found = await one(payload.find({ collection: 'digests', where: { edition: { equals: e.id } }, limit: 1, depth: 0, draft: true }))
  // Mavjud band ID’lari saqlanadi: aks holda Payload yangi bandlarning lokal matnlarini yozmaydi.
  if (found) doc.items.forEach((item, i) => Object.assign(item, found.items?.[i]?.id ? { id: found.items[i]!.id } : {}))
  if (found) await payload.update({ collection: 'digests', id: found.id, locale: 'uz', data: doc as never, context: { fixture: true } })
  else await payload.create({ collection: 'digests', locale: 'uz', data: doc as never, context: { fixture: true } })
  editions++
}

// Bosh sahifa tanlovi (V26 D.home va yakuniy DOM’dagi bloklar).
const pick = (list: string[]) => list.map((id) => ids[id]).filter(Boolean)
await payload.updateGlobal({
  slug: 'homepage',
  locale: 'uz',
  data: {
    mode: 'manual',
    lead: ids[data.home.hero],
    latest: pick(data.home.latest.filter((id) => id !== data.home.hero)),
    editorsPicks: pick(data.home.editors),
    dossiers: ['islamic', 'digital', 'payments'].map((k) => topics[k]),
    analysis: pick(data.home.analysis),
    explainers: pick(data.home.practical),
    followTopics: ['islamic', 'bnpl', 'ai'].map((k) => topics[k]),
    timeline: { title: 'Raqamli biznes bankingi', items: pick(['business-feed', 'business', 'digital-journey']) },
    _status: 'published',
  } as never,
})

// Puls Data (V26 D.datasets). Qatorlardagi shartli tashkilotlar (V26 D.entities: bank-a, bank-b,
// payment-c) — V26 yakuniy DOM’idagi nom bilan (p11 “Namuna” so‘zini olib tashlaydi). Qiymatlar sun’iy:
// isSample belgisi CSV va schema.org tavsifida buni aytadi.
const entityOrg: Record<string, number> = {}
for (const ds of Object.values(data.datasets)) {
  for (const s of ds.series) {
    if (entityOrg[s.entity]) continue
    const e = data.entities[s.entity]
    const found = await one(payload.find({ collection: 'organizations', where: { slug: { equals: s.entity } }, limit: 1, depth: 0 }))
    entityOrg[s.entity] = found
      ? found.id
      : (await payload.create({ collection: 'organizations', locale: 'uz', data: { slug: s.entity, name: e.name.replace(/^Namuna\s+/, ''), type: ENTITY_TYPE[e.type] ?? 'bank' } as never })).id
  }
}
for (const [index, ds] of Object.values(data.datasets).entries()) {
  const doc = ds.docId ? data.documents[ds.docId] : undefined
  const fields = {
    name: ds.name,
    slug: ds.id,
    description: ds.description,
    unit: ds.unit,
    currency: ds.currency,
    periodType: ds.periodType,
    standard: ds.standard,
    periods: ds.years.map((label) => ({ label })),
    series: ds.series.map((s) => ({ organization: entityOrg[s.entity], values: s.values, color: s.color })),
    method: ds.method,
    isSample: true,
    sourceDocument: doc ? { title: doc.title, date: doc.date, status: doc.status } : {},
    articles: ds.articleIds.map((id) => ids[id]).filter(Boolean),
    dataUpdatedAt: ds.updatedAt,
    order: index,
  }
  const found = await one(payload.find({ collection: 'datasets', where: { slug: { equals: ds.id } }, limit: 1, depth: 0 }))
  const saved = found
    ? await payload.update({ collection: 'datasets', id: found.id, locale: 'uz', data: fields as never })
    : await payload.create({ collection: 'datasets', locale: 'uz', data: fields as never })
  // Datasets v2: versiyasi yo‘q to‘plamga 1-versiya (tasdiqlangan) + series × periods kuzatuvlari (migratsiyadagi ko‘chirish bilan bir xil).
  const hasVersion = (await payload.count({ collection: 'dataset-versions', where: { dataset: { equals: saved.id } } })).totalDocs > 0
  if (!hasVersion) {
    const observations = ds.series.flatMap((s) =>
      ds.years.map((period, i) => ({ organization: entityOrg[s.entity], period, value: typeof s.values[i] === 'number' ? s.values[i] : null })),
    )
    await createDatasetVersion(
      payload,
      { dataset: saved, observations, status: 'approved', changeNote: 'Dastlabki ko‘chirish', diff: { added: observations.length, changed: 0, removed: 0, unchanged: 0 }, keepDataUpdatedAt: true },
    )
  }
}

// “Puls haqida” va Premium sahifalari (V26 #/about, #/premium yakuniy DOM). Uch tilda: ru/en — tabiiy tarjima.
// Massiv qatorlari tillar orasida umumiy: avval uz yoziladi, so‘ng ru/en o‘sha qator ID’lari bilan.
type Tree = { [k: string]: unknown }
function withIds(base: unknown, next: unknown): unknown {
  if (Array.isArray(next)) return next.map((row, i) => withIds((base as unknown[] | undefined)?.[i], row))
  if (next && typeof next === 'object') {
    const out: Tree = {}
    const b = (base ?? {}) as Tree
    if (b.id) out.id = b.id
    for (const [k, v] of Object.entries(next as Tree)) out[k] = withIds(b[k], v)
    return out
  }
  return next
}
async function seedGlobal(slug: 'about-page' | 'premium-page' | 'info-pages', byLocale: Record<'uz' | 'ru' | 'en', Tree>) {
  await payload.updateGlobal({ slug, locale: 'uz', data: byLocale.uz as never })
  const base = await payload.findGlobal({ slug, locale: 'uz', depth: 0 })
  for (const locale of ['ru', 'en'] as const) await payload.updateGlobal({ slug, locale, data: withIds(base, byLocale[locale]) as never })
}

const p = (texts: string[]) => texts.map((text) => ({ text }))
await seedGlobal('about-page', {
  uz: {
    title: 'Puls haqida',
    lead: 'Banklar, fintex va iqtisodiyot — fakt, kontekst va ta’sir bilan.',
    showFounder: true,
    paragraphs: p([
      'Puls moliyaviy axborotni sodda tushuntirish, voqealarni asl manbaga bog‘lash va mavzularni davomiy kuzatish uchun yaratilmoqda.',
      'pulsnotes.uz ochiq media, Puls App esa ichki tahririyat ish muhiti sifatida ajratilgan.',
    ]),
  },
  ru: {
    title: 'О Puls',
    lead: 'Банки, финтех и экономика — факты, контекст и влияние.',
    paragraphs: p([
      'Puls создаётся, чтобы просто объяснять финансовую информацию, связывать события с первоисточником и последовательно следить за темами.',
      'pulsnotes.uz — открытое медиа, а Puls App — отдельная внутренняя рабочая среда редакции.',
    ]),
  },
  en: {
    title: 'About Puls',
    lead: 'Banks, fintech and the economy — with facts, context and impact.',
    paragraphs: p([
      'Puls is being built to explain financial information simply, link events to their original source and follow topics over time.',
      'pulsnotes.uz is the open publication; Puls App is a separate internal newsroom workspace.',
    ]),
  },
})

const banking = await mediaFor('banking')
const premiumLinks = (l: 'uz' | 'ru' | 'en') => {
  const seg = { uz: ['dayjest', 'mavzu', 'tashkilot'], ru: ['daydzhest', 'tema', 'organizatsiya'], en: ['digest', 'topic', 'organization'] }[l]
  return [`/${l}/${seg[0]}/`, `/${l}/${seg[1]}/islomiy-moliya/`, `/${l}/${seg[2]}/bank-a/`, `/${l}/data/?dataset=bank-assets`]
}
const premiumContent = (
  l: 'uz' | 'ru' | 'en',
  t: { title: string; lead: string; productsTitle: string; products: [string, string][]; plansTitle: string; plansLead: string; plans: [string, string, string[]][]; note: string; materialsTitle: string; compareTitle: string; compareFirstColumn: string; rows: [string, string[]][] },
): Tree => ({
  title: t.title,
  lead: t.lead,
  ...(l === 'uz' ? { image: banking } : {}),
  productsTitle: t.productsTitle,
  products: t.products.map(([title, text], i) => ({ title, text, link: premiumLinks(l)[i] })),
  plansTitle: t.plansTitle,
  plansLead: t.plansLead,
  plans: t.plans.map(([name, text, features], i) => ({ name, text, features: p(features), note: t.note, ...(l === 'uz' ? { featured: i === 1 } : {}) })),
  materialsTitle: t.materialsTitle,
  compareTitle: t.compareTitle,
  compareFirstColumn: t.compareFirstColumn,
  compareRows: t.rows.map(([label, values]) => ({ label, values: p(values) })),
})
await seedGlobal('premium-page', {
  uz: premiumContent('uz', {
    title: 'Qarorlar uchun chuqurroq kontekst.',
    lead: 'Hisobot, kuzatuv va ma’lumotlar — professional o‘quvchining ish jarayoni uchun.',
    productsTitle: 'Mahsulot',
    products: [
      ['Haftalik bank bozori sharhi', 'Hafta ichidagi o‘zgarishlar, taqqoslash va manbalar.'],
      ['Regulyator o‘zgarishlari kuzatuvi', 'Hujjat maqomi, vaqt chizig‘i va tegishli mavzular.'],
      ['Chuqur kompaniya tahlili', 'Tashkilot, mahsulotlar, raqamlar va cheklovlar.'],
      ['Manbali taqqoslash va eksport', 'Davr va birlik bilan jadval hamda CSV.'],
    ],
    plansTitle: 'Puls Premium',
    plansLead: 'Professional tahlillar, sektor hisobotlari va kuzatuvlar.',
    plans: [
      ['Individual', 'Chuqur materiallarni muntazam o‘qish.', ['Premium tahlillar', 'Saqlash va mavzu kuzatuvi', 'Maxsus dayjestlar']],
      ['Jamoa', 'Jamoa uchun umumiy axborot maydoni.', ['Jamoaviy foydalanish modeli', 'Sektor kuzatuvlari', 'Maxsus hisobotlar']],
      ['Data', 'Moliyaviy ma’lumot bilan ishlash.', ['Tarixiy qatorlar', 'Taqqoslash va metodologiya', 'CSV eksport']],
    ],
    note: 'Narx va ishga tushish sanasi keyin e’lon qilinadi.',
    materialsTitle: 'Premium materiallar',
    compareTitle: 'Paketlar o‘rtasidagi farq',
    compareFirstColumn: 'Imkoniyat',
    rows: [
      ['Chuqur tahlillar', ['Shaxsiy o‘qish', 'Jamoaviy foydalanish', 'Data bilan bog‘liq tahlil']],
      ['Asosiy mahsulot', ['Sharh va kuzatuv', 'Umumiy hisobotlar', 'Dataset va eksport']],
      ['Kirish', ['', 'Taklif ko‘rinishi', 'Ochiq datasetlar']],
      ['Narx', ['Haqiqiy taklif tayyorlanganda belgilanadi']],
    ],
  }),
  ru: premiumContent('ru', {
    title: 'Больше контекста для решений.',
    lead: 'Отчёты, мониторинг и данные — для рабочего процесса профессионального читателя.',
    productsTitle: 'Продукт',
    products: [
      ['Еженедельный обзор банковского рынка', 'Изменения за неделю, сравнения и источники.'],
      ['Мониторинг регуляторных изменений', 'Статус документа, хронология и связанные темы.'],
      ['Глубокий анализ компании', 'Организация, продукты, цифры и ограничения.'],
      ['Сравнение с источниками и экспорт', 'Таблица с периодом и единицами, а также CSV.'],
    ],
    plansTitle: 'Puls Premium',
    plansLead: 'Профессиональная аналитика, отраслевые отчёты и мониторинг.',
    plans: [
      ['Индивидуальный', 'Регулярное чтение глубоких материалов.', ['Премиальная аналитика', 'Сохранение и отслеживание тем', 'Специальные дайджесты']],
      ['Команда', 'Общее информационное пространство для команды.', ['Модель командного доступа', 'Отраслевой мониторинг', 'Специальные отчёты']],
      ['Data', 'Работа с финансовыми данными.', ['Исторические ряды', 'Сравнение и методология', 'Экспорт в CSV']],
    ],
    note: 'Цена и дата запуска будут объявлены позже.',
    materialsTitle: 'Премиальные материалы',
    compareTitle: 'Чем отличаются пакеты',
    compareFirstColumn: 'Возможность',
    rows: [
      ['Глубокая аналитика', ['Личное чтение', 'Командное использование', 'Аналитика на основе данных']],
      ['Основной продукт', ['Обзоры и мониторинг', 'Общие отчёты', 'Датасеты и экспорт']],
      ['Доступ', ['', 'Формат предложения', 'Открытые датасеты']],
      ['Цена', ['Будет определена, когда предложение будет готово']],
    ],
  }),
  en: premiumContent('en', {
    title: 'Deeper context for decisions.',
    lead: 'Reports, monitoring and data — built for a professional reader’s workflow.',
    productsTitle: 'Product',
    products: [
      ['Weekly banking market review', 'The week’s changes, comparisons and sources.'],
      ['Regulatory change tracker', 'Document status, timeline and related topics.'],
      ['In-depth company analysis', 'Organisation, products, figures and limitations.'],
      ['Sourced comparison and export', 'Tables with period and unit, plus CSV.'],
    ],
    plansTitle: 'Puls Premium',
    plansLead: 'Professional analysis, sector reports and monitoring.',
    plans: [
      ['Individual', 'Regular reading of in-depth pieces.', ['Premium analysis', 'Saving and topic following', 'Special digests']],
      ['Team', 'A shared information space for a team.', ['Team access model', 'Sector monitoring', 'Special reports']],
      ['Data', 'Working with financial data.', ['Historical series', 'Comparison and methodology', 'CSV export']],
    ],
    note: 'Pricing and launch date will be announced later.',
    materialsTitle: 'Premium stories',
    compareTitle: 'How the plans differ',
    compareFirstColumn: 'Feature',
    rows: [
      ['In-depth analysis', ['Personal reading', 'Team use', 'Data-driven analysis']],
      ['Core product', ['Reviews and monitoring', 'Shared reports', 'Datasets and export']],
      ['Access', ['', 'Offer format', 'Open datasets']],
      ['Price', ['To be set when the offer is ready']],
    ],
  }),
})

// Tahririy siyosat, Tuzatishlar, Aloqa (V26 #/policy, #/corrections, #/contact yakuniy DOM). uz — V26 dan aynan; ru/en — tabiiy tarjima.
await seedGlobal('info-pages', {
  uz: {
    policy: {
      title: 'Tahririy siyosat',
      lead: 'Fakt, tomon bayonoti, tahririy hisob va muallif fikri ajratiladi.',
      paragraphs: p([
        'Muhim da’volar asl hujjat, sana va tegishli dalil joyi bilan tekshiriladi. Maqola yangilansa, uning sanasi va tuzatish mazmuni ochiq qayd etiladi.',
        'Hamkorlik materiallari alohida belgilanadi.',
      ]),
    },
    corrections: {
      title: 'Tuzatishlar va aniqlashtirishlar',
      lead: 'Nima o‘zgargani va qaysi materialga tegishli ekani ochiq qayd etiladi.',
      itemLabel: 'aniqlashtirish',
      emptyText: 'Haqiqiy nashr tuzatilganda asl maqola havolasi, tuzatish sanasi va nima o‘zgargani shu sahifada qayd etiladi.',
    },
    contact: {
      title: 'Aloqa',
      lead: 'Puls loyihasini Telegram orqali kuzating.',
      paragraphs: p(['Kanal havolasi orqali @pulsnotes’ga o‘ting. Reklama va hamkorlik uchun biz bilan bog‘laning.']),
    },
  },
  ru: {
    policy: {
      title: 'Редакционная политика',
      lead: 'Факты, заявления сторон, редакционные расчёты и мнение автора разделяются.',
      paragraphs: p([
        'Важные утверждения проверяются по первоисточнику, дате и конкретному месту в документе. Если материал обновляется, его дата и суть исправления открыто фиксируются.',
        'Партнёрские материалы маркируются отдельно.',
      ]),
    },
    corrections: {
      title: 'Исправления и уточнения',
      lead: 'Мы открыто фиксируем, что изменилось и к какому материалу это относится.',
      itemLabel: 'уточнение',
      emptyText: 'Когда опубликованный материал исправляется, здесь указываются ссылка на него, дата исправления и что именно изменилось.',
    },
    contact: {
      title: 'Контакты',
      lead: 'Следите за проектом Puls в Telegram.',
      paragraphs: p(['Перейдите в @pulsnotes по ссылке на канал. По вопросам рекламы и сотрудничества свяжитесь с нами.']),
    },
  },
  en: {
    policy: {
      title: 'Editorial policy',
      lead: 'Facts, statements by the parties, editorial calculations and the author’s opinion are kept separate.',
      paragraphs: p([
        'Key claims are checked against the original document, its date and the exact location of the evidence. When a story is updated, its date and the substance of the correction are recorded openly.',
        'Partner content is labelled separately.',
      ]),
    },
    corrections: {
      title: 'Corrections and clarifications',
      lead: 'We record openly what changed and which story it applies to.',
      itemLabel: 'clarification',
      emptyText: 'When a published story is corrected, this page lists a link to it, the date of the correction and what changed.',
    },
    contact: {
      title: 'Contact',
      lead: 'Follow the Puls project on Telegram.',
      paragraphs: p(['Open @pulsnotes via the channel link. For advertising and partnerships, get in touch with us.']),
    },
  },
})

// Lug‘at (PLAN.md 11): faqat V26 o‘zi izohlagan atamalar (D.glossary — maqoladagi “Atamalar” bloki), faqat o‘zbekcha.
// ru/en ta’riflari tasdiqlangan manbadan kiritilmaguncha bo‘sh qoladi (u tillarda sahifa ham, hreflang ham yo‘q).
const GLOSSARY_TOPICS: Record<string, string> = { BNPL: 'bnpl' }
let glossaryCount = 0
for (const [key, definition] of Object.entries(data.glossary ?? {})) {
  const slug = slugify(key)
  const topicKey = GLOSSARY_TOPICS[key]
  // Bog‘liq materiallar: V26 da shu mavzu bilan belgilangan materiallar (eng yangi 5 tasi).
  const related = topicKey
    ? data.articles
        .filter((a) => a.topics.includes(topicKey) && ids[a.id])
        .sort((x, y) => Date.parse(y.publishedAt) - Date.parse(x.publishedAt))
        .slice(0, 5)
        .map((a) => ids[a.id])
    : []
  const fields = {
    term: key === key.toLowerCase() ? key.charAt(0).toUpperCase() + key.slice(1) : key,
    slug,
    shortDefinition: definition,
    topics: topicKey && topics[topicKey] ? [topics[topicKey]] : [],
    relatedArticles: related,
    _status: 'published',
  }
  const found = await one(payload.find({ collection: 'glossary-terms', locale: 'uz', where: { slug: { equals: slug } }, limit: 1, depth: 0, draft: true }))
  if (found) await payload.update({ collection: 'glossary-terms', id: found.id, locale: 'uz', data: fields as never })
  else await payload.create({ collection: 'glossary-terms', locale: 'uz', data: fields as never })
  glossaryCount++
}

console.log(`V26 namunalari: ${Object.keys(ids).length} material, ${editions} dayjest, ${Object.keys(topics).length} mavzu, ${Object.keys(media).length} muqova, ${Object.keys(data.datasets).length} dataset, ${productCount} mahsulot, ${regulations} hujjat, ${glossaryCount} atama.`)
process.exit(0)
