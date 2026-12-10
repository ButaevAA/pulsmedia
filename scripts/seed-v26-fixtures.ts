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

import config from '../src/payload.config'

type V26Article = {
  id: string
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
  premium?: boolean
  sourceName?: string
  sourceUrl?: string
  sourceDateOnly?: boolean
  sources?: Array<{ name?: string; issuer?: string; title?: string; url?: string; href?: string }>
}
type V26Data = {
  articles: V26Article[]
  topics: Record<string, { name: string; desc?: string; dossier?: { summary?: string; imageKey?: string } }>
  home: { hero: string; latest: string[]; editors: string[]; analysis: string[]; practical: string[] }
  companies: Record<string, { name: string; desc?: string; articles: string[] }>
  curated: Record<string, Array<[string, string]>>
  entities: Record<string, { name: string; type: string }>
  documents: Record<string, { title: string; date: string; status: string }>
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

const ids: Record<string, number> = {}
for (const a of data.articles) {
  const slug = a.slug ?? a.id
  const source = sourceOf(a)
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
      .map(([k]) => organizations[k]),
    authors: [a.author === 'founder' ? founder.id : editorial.id],
    sources: source ? [{ name: source.name, url: source.url }] : [],
    isPremium: !!a.premium,
    publishedAt: a.publishedAt,
    dateOnly: !!a.sourceDateOnly || a.publishedAt.length === 10,
    readingTimeOverride: Number.parseInt(a.time ?? '', 10) || undefined,
    translationStatus: 'ready',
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

// Mavzu dossyesi (V26 p18Hub → p18Pool): arxiv qaydlari (archive-*) mavzu sahifasida ko‘rinmaydi.
for (const [key, id] of Object.entries(topics)) {
  const excludedArticles = data.articles.filter((a) => a.id.startsWith('archive-') && a.topics.includes(key) && ids[a.id]).map((a) => ids[a.id])
  await payload.update({ collection: 'topics', id, locale: 'uz', data: { excludedArticles } as never })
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
const ENTITY_TYPE: Record<string, string> = { Bank: 'bank', 'To‘lov servisi': 'payments' }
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
  if (found) await payload.update({ collection: 'datasets', id: found.id, locale: 'uz', data: fields as never })
  else await payload.create({ collection: 'datasets', locale: 'uz', data: fields as never })
}

console.log(`V26 namunalari: ${Object.keys(ids).length} material, ${editions} dayjest, ${Object.keys(topics).length} mavzu, ${Object.keys(media).length} muqova, ${Object.keys(data.datasets).length} dataset.`)
process.exit(0)
