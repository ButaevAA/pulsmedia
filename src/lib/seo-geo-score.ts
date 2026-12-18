import type { Locale } from './i18n'
import { locales } from './i18n'
import { lexicalToText } from './lexical'

/**
 * SEO/GEO sifat bahosi (PLAN.md 12.2 qaror 1; addendum 4.3, 4.4). Puls ichki QA rubrikasi, platformalarning
 * ranking algoritmi emas.
 *
 * Sof va deterministik: faqat materialning o‘z ma’lumotlari (sarlavha, lead, asosiy fikrlar, Lexical matn, SEO
 * maydonlari, muqova alt, mualliflar, manbalar, faktlar, intent, entity, tillar, sanalar, tuzatish izohi, format).
 * Tarmoq, AI yoki taxmin yo‘q: dalil yo‘q bo‘lsa — ball ham yo‘q, o‘rniga aniq tuzatish vazifasi.
 * Formatga mos: qisqa yangilikdan FAQ, metodika yoki uzun tahlil talab qilinmaydi.
 *
 * Har til uchun alohida: SEO 0–10 va GEO 0–10, har mezon bo‘yicha ball va “Tuzatish: …” vazifalari.
 */

export type SourceKind = 'primary' | 'secondary'
/** Manba qatori. `kind` va `ref` — “sources” bosqichidagi maydonlar (bo‘lmasligi mumkin). */
export type ScoreSource = {
  name?: string | null
  url?: string | null
  kind?: string | null
  publishedAt?: string | null
  checkedAt?: string | null
  /** Manbalar jadvalidagi hujjat (populated bo‘lsa obyekt). */
  ref?: { kind?: string | null; sourceType?: string | null; url?: string | null; name?: string | null; documentDate?: string | null; lastCheckedAt?: string | null } | number | string | null
}
export type ScoreFact = {
  /** Fakt matni: til bo‘yicha (locale: 'all') yoki joriy til uchun satr. */
  claim?: Partial<Record<Locale, string | null>> | string | null
  claimType?: string | null
  value?: number | null
  unit?: string | null
  currency?: string | null
  period?: string | null
  baseline?: string | null
  sourceUrl?: string | null
  sourceRef?: unknown
  locator?: string | null
  checkedAt?: string | null
  eventDate?: string | null
  announcedAt?: string | null
  effectiveAt?: string | null
  verified?: boolean | null
}
export type ScoreVariant = {
  title?: string | null
  slug?: string | null
  lead?: string | null
  keyPoints?: Array<string | null> | null
  /** Lexical JSON (havolalar, sarlavhalar va ro‘yxatlar shu yerdan o‘qiladi). */
  body?: unknown
  seoTitle?: string | null
  seoDescription?: string | null
  coverAlt?: string | null
  hasOgImage?: boolean
  ogImageAlt?: string | null
  translationStatus?: string | null
  intent?: string | null
  correctionNote?: string | null
}
export type ScoreArticle = {
  format?: string | null
  section?: unknown
  authorsCount: number
  hasCover: boolean
  robots?: { noindex?: boolean | null; nosnippet?: boolean | null } | null
  exception?: { enabled?: boolean | null; reason?: string | null } | null
  sources?: ScoreSource[] | null
  facts?: ScoreFact[] | null
  topicsCount?: number
  organizationsCount?: number
  /** “sources” bosqichidagi `targetEntities` (bo‘lmasligi mumkin). */
  targetEntitiesCount?: number
  relatedCount?: number
  /** Tashkilot / entity nomlari (lead’da tilga olinganini tekshirish uchun). */
  entityNames?: Partial<Record<Locale, string[]>>
  publishedAt?: string | null
  firstPublishedAt?: string | null
  contentUpdatedAt?: string | null
  variants: Partial<Record<Locale, ScoreVariant>>
  slugConflicts?: Partial<Record<Locale, boolean>>
  duplicateTitles?: Partial<Record<Locale, boolean>>
  duplicateDescriptions?: Partial<Record<Locale, boolean>>
  /** Saytning o‘z hostlari (ichki havolalar). */
  siteHosts?: string[]
}

export type Criterion = { key: string; label: string; points: number; max: number; tasks: string[] }
export type LocaleScore = { seo: number; geo: number; criteria: { seo: Criterion[]; geo: Criterion[] }; tasks: string[]; autoAt: string }
export type Scores = Partial<Record<Locale, LocaleScore>>

/** Rubrika (addendum 4.4). Jami har biri 10.0. */
export const SEO_RUBRIC = [
  { key: 'intent', label: 'Qidiruv niyati va foydali, original mazmun', max: 2 },
  { key: 'structure', label: 'Title, description, H1 va semantik tuzilma', max: 1.5 },
  { key: 'crawl', label: 'Crawlability, canonical, indekslash va hreflang', max: 2 },
  { key: 'schema', label: 'Structured data va metadata mosligi', max: 1.5 },
  { key: 'links', label: 'Ichki havolalar, media, mobil va accessibility', max: 1 },
  { key: 'trust', label: 'Muallif, manba, dolzarblik va ishonchlilik', max: 2 },
] as const
export const GEO_RUBRIC = [
  { key: 'answer', label: 'Savolga aniq va kontekstli javob', max: 2 },
  { key: 'evidence', label: 'Birlamchi manbalar va claim-level dalil', max: 2.5 },
  { key: 'precision', label: 'Fakt, birlik, davr, entity va status aniqligi', max: 2 },
  { key: 'original', label: 'Original qiymat, ekspertlik va metodologiya', max: 1.5 },
  { key: 'machine', label: 'Mashina o‘qishi va semantik tuzilma', max: 1 },
  { key: 'fresh', label: 'Dolzarblik, tuzatish va til mosligi', max: 1 },
] as const

/** Format guruhlari: qisqa xabar, muallif ovozi, chuqur material. */
export type FormatClass = 'short' | 'voice' | 'long'
export function formatClass(format: string | null | undefined): FormatClass {
  if (format === 'opinion' || format === 'interview') return 'voice'
  if (format === 'analysis' || format === 'explainer' || format === 'numbers' || format === 'review' || format === 'case' || format === 'research') return 'long'
  return 'short'
}
/** Matnning eng kam hajmi (so‘z). Qisqa yangilikka uzun tahlil majburlanmaydi. */
const MIN_WORDS: Record<FormatClass, number> = { short: 60, voice: 250, long: 400 }
const LEAD_MIN = 60
const LEAD_MAX = 300
const DESC_MIN = 50
const DESC_MAX = 170
const TITLE_MIN = 20
const TITLE_MAX = 110
// Sayt <title> ni 60 belgida qisqartiradi (src/lib/seo.ts fitTitle); SEO title shu hajmga sig‘sin.
const SEO_TITLE_MAX = 60
const PARAGRAPH_MAX_WORDS = 120
/** Manba sanasi nashrdan shuncha kundan eski bo‘lsa — eskirgan. */
const SOURCE_STALE_DAYS = 365

/** Rasmiy (birlamchi) manba domenlari: `kind` belgilanmagan bo‘lsa, URL bo‘yicha aniqlash. */
const OFFICIAL_HOSTS = ['gov.uz', 'cbu.uz', 'lex.uz', 'stat.uz', 'mf.uz', 'uzse.uz', 'imv.uz', 'napp.uz', 'customs.uz', 'soliq.uz', 'president.uz', 'parliament.gov.uz']
const DEFAULT_SITE_HOSTS = ['pulsnotes.uz']

/* ───────────── yordamchilar ───────────── */

const round2 = (n: number) => Math.round(n * 100) / 100
const clamp01 = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0)
const trim = (s: string | null | undefined) => (s ?? '').trim()
const words = (s: string) => s.split(/\s+/).filter(Boolean).length
const norm = (s: string | null | undefined) => trim(s).replace(/\s+/g, ' ').toLowerCase()

export function hostOf(url: string | null | undefined): string | null {
  const u = trim(url)
  if (!/^https?:\/\//i.test(u)) return null
  try {
    return new URL(u).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return null
  }
}
const hostMatches = (host: string, list: string[]) => list.some((h) => host === h || host.endsWith(`.${h}`))

/** Matndagi sonlar (tillar o‘rtasida solishtirish uchun): “1 000”, “1,000” → 1000; “1,5” → 1.5. */
export function numberTokens(text: string | null | undefined): string[] {
  const s = (text ?? '').replace(/(\d)[\s  ](?=\d{3}\b)/g, '$1')
  const out = new Set<string>()
  for (const m of s.match(/\d+(?:[.,]\d+)*/g) ?? []) {
    const t = /^\d{1,3}([.,]\d{3})+$/.test(m) ? m.replace(/[.,]/g, '') : m.replace(',', '.')
    out.add(t.replace(/^0+(?=\d)/, ''))
  }
  return [...out].sort()
}

type LexNode = { type?: string; tag?: string; text?: string; children?: LexNode[]; fields?: { url?: string; linkType?: string; doc?: unknown } | null; url?: string }
export type BodyStats = {
  text: string
  words: number
  paragraphs: number
  longParagraphs: number
  headings: number
  h1: number
  lists: number
  tables: number
  links: Array<{ url: string; internal: boolean; host: string | null }>
}

/** Lexical matn tahlili: so‘zlar, paragraflar, sarlavhalar, ro‘yxatlar, jadvallar, havolalar. */
export function bodyStats(body: unknown, siteHosts: string[] = DEFAULT_SITE_HOSTS): BodyStats {
  const stats: BodyStats = { text: lexicalToText(body), words: 0, paragraphs: 0, longParagraphs: 0, headings: 0, h1: 0, lists: 0, tables: 0, links: [] }
  stats.words = words(stats.text)
  const root = (body as { root?: LexNode } | null)?.root
  const walk = (n: LexNode) => {
    if (n.type === 'paragraph') {
      const w = words(lexicalToText({ root: { children: [n] } }))
      if (w > 0) stats.paragraphs++
      if (w > PARAGRAPH_MAX_WORDS) stats.longParagraphs++
    } else if (n.type === 'heading') {
      if (n.tag === 'h1') stats.h1++
      else stats.headings++
    } else if (n.type === 'list') stats.lists++
    else if (n.type === 'table') stats.tables++
    else if (n.type === 'link' || n.type === 'autolink') {
      const url = trim(n.fields?.url ?? n.url)
      const host = hostOf(url)
      const internal = n.fields?.linkType === 'internal' || (url.startsWith('/') && !url.startsWith('//')) || (!!host && hostMatches(host, siteHosts))
      stats.links.push({ url, internal, host })
    }
    n.children?.forEach(walk)
  }
  if (root) walk(root)
  return stats
}

const claimIn = (f: ScoreFact, l: Locale): string => (typeof f.claim === 'string' ? f.claim : trim(f.claim?.[l] ?? ''))
const refObj = (s: ScoreSource) => (s.ref && typeof s.ref === 'object' ? s.ref : null)
const sourceUrl = (s: ScoreSource) => trim(s.url) || trim(refObj(s)?.url)
const sourceDate = (s: ScoreSource) => trim(s.publishedAt) || trim(refObj(s)?.documentDate) || null
const sourceChecked = (s: ScoreSource) => trim(s.checkedAt) || trim(refObj(s)?.lastCheckedAt) || null
const PRIMARY_TYPES = new Set(['regulator', 'government', 'bank', 'company', 'statistics'])

/** Manba turi: aniq belgilangan (`kind`), manbalar jadvalidagi turi yoki rasmiy domen (taxminiy). */
export function sourceKind(s: ScoreSource): { kind: SourceKind | null; inferred: boolean } {
  const k = s.kind ?? refObj(s)?.kind
  if (k === 'primary' || k === 'secondary') return { kind: k, inferred: false }
  const t = refObj(s)?.sourceType
  if (t) return { kind: PRIMARY_TYPES.has(t) ? 'primary' : 'secondary', inferred: true }
  const host = hostOf(sourceUrl(s))
  if (host && hostMatches(host, OFFICIAL_HOSTS)) return { kind: 'primary', inferred: true }
  return { kind: null, inferred: true }
}

/** Fakt turi (eski qiymatlar ham): fact | calculation | estimate | forecast | opinion. */
export function claimKind(t: string | null | undefined): 'fact' | 'calculation' | 'estimate' | 'forecast' | 'opinion' {
  if (t === 'calculation' || t === 'estimate' || t === 'forecast' || t === 'opinion') return t
  // 'statement' (kompaniya bayonoti) — manbasi bor fakt sifatida tekshiriladi.
  return 'fact'
}
const factHasEvidence = (f: ScoreFact) => !!f.sourceRef || !!hostOf(f.sourceUrl)
const factIsNumeric = (f: ScoreFact, l: Locale) => typeof f.value === 'number' || /\d/.test(claimIn(f, l))
const factHasDate = (f: ScoreFact) => !!(f.eventDate || f.announcedAt || f.effectiveAt || f.checkedAt || trim(f.period))
const daysBetween = (a: string, b: string) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) / 86400e3

class Builder {
  c: Criterion
  constructor(key: string, label: string, max: number) {
    this.c = { key, label, max, points: 0, tasks: [] }
  }
  /** `share` — 0..1 (yoki boolean); to‘liq bo‘lmasa vazifa qo‘shiladi. */
  check(weight: number, share: number | boolean, task?: string) {
    const s = clamp01(typeof share === 'boolean' ? (share ? 1 : 0) : share)
    this.c.points += weight * s
    if (s < 1 && task) this.c.tasks.push(`Tuzatish: ${task}`)
  }
  done(): Criterion {
    this.c.points = round2(Math.min(this.c.max, this.c.points))
    return this.c
  }
}
const rubric = (list: ReadonlyArray<{ key: string; label: string; max: number }>, key: string) => {
  const r = list.find((x) => x.key === key)!
  return new Builder(r.key, r.label, r.max)
}

/* ───────────── baholash ───────────── */

/** Bitta til versiyasining SEO va GEO bahosi. `now` — faqat `autoAt` uchun (ball vaqtga bog‘liq emas). */
export function scoreLocale(a: ScoreArticle, l: Locale, now: Date = new Date()): LocaleScore {
  const v = a.variants[l] ?? {}
  const fc = formatClass(a.format)
  const short = fc === 'short'
  const siteHosts = [...DEFAULT_SITE_HOSTS, ...(a.siteHosts ?? [])]
  const b = bodyStats(v.body, siteHosts)
  const title = trim(v.title)
  const lead = trim(v.lead)
  const kps = (v.keyPoints ?? []).map(trim).filter(Boolean)
  const intent = trim(v.intent)
  const sources = (a.sources ?? []).filter((s) => sourceUrl(s) || trim(s.name))
  const kinds = sources.map(sourceKind)
  const explicitPrimary = kinds.some((k) => k.kind === 'primary' && !k.inferred)
  const inferredPrimary = !explicitPrimary && kinds.some((k) => k.kind === 'primary')
  const sourceHosts = sources.map((s) => hostOf(sourceUrl(s))).filter(Boolean) as string[]
  const inlineSource = b.links.some((x) => !x.internal && x.host && sourceHosts.some((h) => x.host === h || x.host!.endsWith(`.${h}`) || h.endsWith(`.${x.host}`)))
  const facts = (a.facts ?? []).filter((f) => claimIn(f, l) || typeof f.value === 'number')
  const factClaims = facts.filter((f) => claimKind(f.claimType) === 'fact' || claimKind(f.claimType) === 'calculation')
  const numericFacts = facts.filter((f) => factIsNumeric(f, l))
  const bodyHasNumbers = /\d/.test(b.text)
  const otherReady = locales.filter((o) => o !== l && a.variants[o]?.translationStatus === 'ready')
  const entities = Math.max(a.targetEntitiesCount ?? 0, a.organizationsCount ?? 0)
  const opinionLike = fc === 'voice' && factClaims.length === 0

  /* ── SEO ── */
  const s1 = rubric(SEO_RUBRIC, 'intent')
  s1.check(0.8, b.words / MIN_WORDS[fc], `matn juda qisqa (${b.words} so‘z; bu format uchun kamida ${MIN_WORDS[fc]}). Mazmunni kontekst va ta’sir bilan to‘ldiring.`)
  s1.check(0.4, lead.length >= LEAD_MIN && norm(lead) !== norm(title) ? 1 : lead ? 0.5 : 0, lead ? `lead kamida ${LEAD_MIN} belgi bo‘lsin va sarlavhani takrorlamasin.` : 'qisqa kirish (lead) yozing.')
  s1.check(0.3, kps.length >= 2 ? 1 : kps.length / 2, 'kamida 2 ta asosiy fikr yozing.')
  s1.check(0.5, intent ? 1 : short ? 0.5 : 0, 'asosiy savol / intentni yozing (o‘quvchi qaysi savolga javob oladi).')
  if (a.duplicateTitles?.[l] || a.duplicateDescriptions?.[l]) {
    s1.c.points -= 0.3
    s1.c.tasks.push('Tuzatish: sarlavha yoki meta description boshqa materialda ham bor — original qiling.')
  }

  const s2 = rubric(SEO_RUBRIC, 'structure')
  s2.check(0.4, title.length >= TITLE_MIN && title.length <= TITLE_MAX ? 1 : title ? 0.5 : 0, title ? `sarlavha ${TITLE_MIN}–${TITLE_MAX} belgi bo‘lsin (hozir ${title.length}).` : 'sarlavha yozing.')
  const seoTitle = trim(v.seoTitle) || title
  s2.check(0.2, !!seoTitle && seoTitle.length <= SEO_TITLE_MAX, `SEO title qidiruvda qisqaradi (${seoTitle.length} belgi): ${SEO_TITLE_MAX} belgigacha SEO title yozing.`)
  const desc = trim(v.seoDescription)
  const otherDescs = locales.filter((o) => o !== l).map((o) => norm(a.variants[o]?.seoDescription)).filter(Boolean)
  const descGood = desc.length >= DESC_MIN && desc.length <= DESC_MAX && norm(desc) !== norm(title) && !otherDescs.includes(norm(desc))
  s2.check(
    0.4,
    descGood ? 1 : !desc && lead.length >= DESC_MIN && lead.length <= DESC_MAX ? 0.75 : desc || lead ? 0.25 : 0,
    desc ? `meta description ${DESC_MIN}–${DESC_MAX} belgi, sarlavha va boshqa tildan farqli bo‘lsin.` : `meta description yozing (${DESC_MIN}–${DESC_MAX} belgi); hozir lead ishlatiladi.`,
  )
  if (fc === 'long') {
    s2.check(0.3, b.headings >= 2 ? 1 : b.headings / 2, 'matnni kamida 2 ta oraliq sarlavha (H2/H3) bilan bo‘ling.')
    s2.check(0.2, b.paragraphs >= 4 ? 1 : b.paragraphs / 4, 'matnni mantiqiy paragraflarga bo‘ling (kamida 4).')
  } else {
    s2.check(0.5, b.paragraphs >= 2 ? 1 : b.paragraphs / 2, 'matnni kamida 2 paragrafga bo‘ling.')
  }
  if (b.h1) {
    s2.c.points -= 0.25
    s2.c.tasks.push('Tuzatish: matn ichida H1 ishlatmang — sahifada H1 sarlavhaning o‘zi.')
  }

  const s3 = rubric(SEO_RUBRIC, 'crawl')
  const slug = trim(v.slug)
  s3.check(0.6, !!slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && !a.slugConflicts?.[l], !slug ? 'slug yozing.' : a.slugConflicts?.[l] ? 'slug boshqa materialda band — o‘zgartiring.' : 'slug faqat kichik lotin harflari, raqam va chiziqchadan iborat bo‘lsin.')
  s3.check(0.4, !!a.section, 'bo‘lim tanlang (canonical manzil bo‘limdan quriladi).')
  s3.check(0.5, !a.robots?.noindex && !a.robots?.nosnippet, 'noindex / nosnippet ni o‘chiring: nashr qilinadigan material indekslanishi kerak.')
  const missingLocales = locales.filter((o) => a.variants[o]?.translationStatus !== 'ready')
  const exceptionOk = !!a.exception?.enabled && trim(a.exception.reason).length >= 10
  s3.check(0.5, v.translationStatus === 'ready' && (missingLocales.length === 0 || exceptionOk), v.translationStatus !== 'ready' ? 'bu til “Tayyor” emas — hreflang’ga kirmaydi.' : `tayyor bo‘lmagan tillar: ${missingLocales.join(', ').toUpperCase()} — tarjima qiling yoki sabab bilan istisno qo‘ying.`)

  const s4 = rubric(SEO_RUBRIC, 'schema')
  s4.check(0.3, !!a.format, 'janrni (format) tanlang — JSON-LD turi (NewsArticle / Article) shundan.')
  s4.check(0.3, a.authorsCount > 0, 'muallifni tanlang (JSON-LD author).')
  s4.check(0.4, a.hasCover, 'muqova rasmi qo‘shing (Article image, ulashish).')
  s4.check(0.3, !!title && title.length <= TITLE_MAX, `sarlavha ${TITLE_MAX} belgidan oshmasin (JSON-LD headline).`)
  const datesOk = !a.contentUpdatedAt || !a.publishedAt || new Date(a.contentUpdatedAt) >= new Date(a.publishedAt)
  s4.check(0.2, datesOk, '“Mazmunli yangilanish” sanasi nashr sanasidan oldin bo‘lmasin (dateModified).')

  const s5 = rubric(SEO_RUBRIC, 'links')
  const internal = b.links.filter((x) => x.internal).length
  s5.check(0.3, internal > 0 ? 1 : (a.relatedCount ?? 0) > 0 || (a.topicsCount ?? 0) > 0 ? (fc === 'long' ? 0.5 : 1) : 0, internal || fc !== 'long' ? 'mavzu tanlang yoki matnga puls. ichidagi tegishli materialga havola qo‘shing.' : 'matnga puls. ichidagi tegishli materialga kamida bitta havola qo‘shing.')
  const altOk = (!a.hasCover || !!trim(v.coverAlt)) && (!v.hasOgImage || !!trim(v.ogImageAlt))
  s5.check(0.4, a.hasCover ? (altOk ? 1 : 0) : 0.5, a.hasCover ? `rasm(lar) uchun shu tilda alt matn yozing${v.hasOgImage && !trim(v.ogImageAlt) ? ' (ulashish rasmi ham)' : ''}.` : 'muqova rasmi va alt matn qo‘shing.')
  s5.check(0.15, !!lead && lead.length <= LEAD_MAX, `lead ${LEAD_MAX} belgigacha bo‘lsin (mobil preview).`)
  s5.check(0.15, b.longParagraphs === 0, `juda uzun paragraflarni bo‘ling (${PARAGRAPH_MAX_WORDS} so‘zdan ortiq: ${b.longParagraphs} ta).`)

  const s6 = rubric(SEO_RUBRIC, 'trust')
  s6.check(0.5, a.authorsCount > 0, 'muallifni ko‘rsating (shaxs yoki Puls tahririyati).')
  s6.check(0.5, sources.length > 0 || opinionLike, 'kamida bitta manba qo‘shing (nashr / tashkilot va URL).')
  s6.check(0.4, inlineSource || opinionLike, 'manbani matn ichida tabiiy havola bilan keltiring (“… deb xabar berdi Markaziy bank”).')
  s6.check(0.3, sources.some((s) => sourceDate(s)) || opinionLike, 'manba hujjatining sanasini kiriting.')
  s6.check(0.3, explicitPrimary || opinionLike ? 1 : inferredPrimary ? 0.75 : sources.length ? 0.5 : 0, inferredPrimary ? 'manba turini (birlamchi / ikkilamchi) aniq belgilang.' : 'birlamchi manba (regulyator, kompaniya, statistika hujjati) qo‘shing.')

  /* ── GEO ── */
  const g1 = rubric(GEO_RUBRIC, 'answer')
  g1.check(0.8, lead.length >= LEAD_MIN && lead.length <= LEAD_MAX ? 1 : lead ? 0.5 : 0, lead ? `lead savolga ${LEAD_MIN}–${LEAD_MAX} belgida to‘g‘ridan-to‘g‘ri javob bersin (hozir ${lead.length}).` : 'lead’da asosiy savolga qisqa va aniq javob yozing.')
  const names = [...(a.entityNames?.[l] ?? []), ...sources.map((s) => trim(s.name))].map(norm).filter((n) => n.length >= 3)
  const leadLow = norm(lead)
  g1.check(0.4, /\d/.test(lead) || names.some((n) => leadLow.includes(n)), 'lead’da kim (tashkilot) va nima (raqam, sana yoki holat) aniq aytilsin.')
  g1.check(0.4, kps.length >= 2 ? 1 : kps.length / 2, 'kamida 2 ta asosiy fikr yozing (qisqa, mustaqil o‘qiladigan jumlalar).')
  g1.check(0.4, intent ? 1 : short ? 0.5 : 0, 'asosiy savol / intentni yozing va lead shu savolga javob berishini tekshiring.')

  const g2 = rubric(GEO_RUBRIC, 'evidence')
  g2.check(0.5, sources.some((s) => hostOf(sourceUrl(s))) || opinionLike, 'manbaning to‘liq URL manzilini kiriting.')
  g2.check(
    1,
    explicitPrimary || opinionLike ? 1 : inferredPrimary ? 0.8 : 0,
    inferredPrimary ? 'manba turini (birlamchi / ikkilamchi) aniq belgilang.' : sources.length ? 'birlamchi manba qo‘shing (regulyator, kompaniya, statistika hujjati) yoki manba turini belgilang.' : 'birlamchi manba qo‘shing.',
  )
  if (factClaims.length) {
    const withEv = factClaims.filter(factHasEvidence).length
    g2.check(0.6, withEv / factClaims.length, `har bir faktga manba bog‘lang (${factClaims.length - withEv} ta faktda manba yo‘q).`)
    const located = factClaims.filter((f) => trim(f.locator) || (factHasEvidence(f) && sources.some((s) => sourceDate(s)))).length
    g2.check(0.4, located / factClaims.length, 'faktlar uchun dalil joyini (sahifa / jadval / band) yoki manba hujjati sanasini kiriting.')
  } else if (opinionLike) {
    g2.check(1, 1)
  } else {
    g2.check(0.6, inlineSource ? (short ? 1 : 0.5) : 0, short ? 'asosiy da’voni manba havolasi bilan matnda keltiring.' : 'asosiy raqam va da’volarni “Muhim faktlar” jadvaliga manbasi bilan kiriting.')
    g2.check(0.4, sources.some((s) => sourceDate(s)), 'manba hujjati sanasini kiriting.')
  }

  const g3 = rubric(GEO_RUBRIC, 'precision')
  if (numericFacts.length) {
    const precise = numericFacts.filter((f) => trim(f.unit) && trim(f.period)).length
    g3.check(0.8, precise / numericFacts.length, `raqamli faktlarga birlik va davrni kiriting (${numericFacts.length - precise} ta faktda yo‘q).`)
  } else {
    g3.check(0.8, !bodyHasNumbers ? 1 : short || fc === 'voice' ? 0.75 : 0.25, 'matndagi asosiy raqamlarni “Muhim faktlar” jadvaliga birlik, davr va manba bilan kiriting.')
  }
  g3.check(0.5, entities > 0, 'material qaysi tashkilot / entity haqida ekanini belgilang (target entity yoki tashkilotlar).')
  g3.check(0.4, facts.length ? facts.filter(factHasDate).length / facts.length : sources.some((s) => sourceDate(s)) || !!a.publishedAt ? 1 : 0.5, facts.length ? 'faktlarga voqea / e’lon / kuchga kirish sanasi yoki davrini kiriting.' : 'voqea yoki manba sanasini kiriting.')
  g3.check(0.3, facts.length ? facts.filter((f) => f.verified).length / facts.length : short || fc === 'voice' ? 1 : 0, facts.length ? 'faktlarni tahririyatda tekshirib “Tahririyat tasdiqladi” deb belgilang.' : 'asosiy faktlarni kiriting va tekshirilganini belgilang.')

  const g4 = rubric(GEO_RUBRIC, 'original')
  if (short) {
    g4.check(0.5, a.authorsCount > 0, 'muallifni ko‘rsating.')
    g4.check(0.5, b.paragraphs >= 2 ? 1 : b.paragraphs / 2, 'xabarga kontekst qo‘shing: nima o‘zgaradi va kimga ta’sir qiladi (kamida 2 paragraf).')
    g4.check(0.5, kps.length >= 2 ? 1 : kps.length / 2, 'asosiy fikrlarda o‘quvchi uchun ahamiyatini yozing.')
  } else if (fc === 'voice') {
    g4.check(0.75, a.authorsCount > 0, 'muallif (ekspert) ko‘rsatilsin.')
    g4.check(0.75, b.words / MIN_WORDS.voice, `muallif fikri yetarli asoslansin (kamida ${MIN_WORDS.voice} so‘z).`)
  } else {
    g4.check(0.5, a.authorsCount > 0, 'muallifni ko‘rsating.')
    g4.check(0.5, /metodolog|qanday hisobl|usul va manba|методолог|как мы считали|methodolog|how we (calculated|counted|measured)/i.test(b.text), 'qanday hisoblangani / metodika va cheklovlarni qisqa bo‘limda yozing.')
    g4.check(0.5, facts.length >= 3 ? 1 : facts.length / 3, 'tahlilning asosiy raqamlarini (kamida 3) “Muhim faktlar” jadvaliga kiriting.')
  }

  const g5 = rubric(GEO_RUBRIC, 'machine')
  g5.check(0.3, kps.length > 0, 'asosiy fikrlar ro‘yxatini to‘ldiring.')
  if (fc === 'long') g5.check(0.4, b.headings >= 2 ? 1 : b.headings / 2, 'oraliq sarlavhalar (H2/H3) qo‘shing — bo‘limlar mustaqil o‘qilsin.')
  else g5.check(0.4, b.paragraphs >= 2 ? 1 : b.paragraphs / 2, 'matnni mantiqiy paragraflarga bo‘ling.')
  const structuredFacts = numericFacts.filter((f) => typeof f.value === 'number' || trim(f.unit)).length
  g5.check(0.3, numericFacts.length ? structuredFacts / numericFacts.length : !bodyHasNumbers ? 1 : short || fc === 'voice' ? 0.5 : 0, 'raqamlarni faktlar jadvalida qiymat va birlik bilan kiriting.')

  const g6 = rubric(GEO_RUBRIC, 'fresh')
  const ref = a.publishedAt || now.toISOString()
  const dated = sources.map((s) => sourceChecked(s) || sourceDate(s)).filter(Boolean) as string[]
  g6.check(0.3, opinionLike && !sources.length ? 1 : dated.length ? (dated.some((d) => daysBetween(d, ref) <= SOURCE_STALE_DAYS) ? 1 : 0.5) : 0, dated.length ? `manba ${SOURCE_STALE_DAYS} kundan eski — dolzarbligini qayta tekshiring.` : 'manba sanasi yoki oxirgi tekshiruv sanasini kiriting.')
  const updatedAfter = a.firstPublishedAt && a.contentUpdatedAt && new Date(a.contentUpdatedAt).getTime() - new Date(a.firstPublishedAt).getTime() > 86400e3
  g6.check(0.3, !updatedAfter || !!trim(v.correctionNote), 'material nashrdan keyin mazmunan yangilangan: shu tilda tuzatish / yangilanish izohini yozing.')
  // Tarjimalarda raqamlar va faktlar bir xil (addendum 4.3).
  const nums = numberTokens([title, lead, ...kps].join(' '))
  const mismatched = otherReady.filter((o) => {
    const ov = a.variants[o]!
    return numberTokens([trim(ov.title), trim(ov.lead), ...(ov.keyPoints ?? []).map(trim)].join(' ')).join('|') !== nums.join('|')
  })
  const missingClaims = facts.filter((f) => {
    const c = f.claim
    return !!c && typeof c === 'object' && otherReady.some((o) => !!trim(c[o]) !== !!claimIn(f, l))
  }).length
  g6.check(
    0.4,
    v.translationStatus === 'ready' ? (mismatched.length === 0 && missingClaims === 0 ? 1 : 0) : 0.5,
    mismatched.length
      ? `sarlavha / lead / asosiy fikrlardagi raqamlar ${mismatched.join(', ').toUpperCase()} versiyasi bilan mos emas — tarjimani tekshiring.`
      : missingClaims
        ? `${missingClaims} ta fakt matni hamma tayyor tillarda yozilmagan.`
        : 'bu til “Tayyor” emas — tarjima va til mosligini tekshiring.',
  )

  const seoCriteria = [s1, s2, s3, s4, s5, s6].map((x) => x.done())
  const geoCriteria = [g1, g2, g3, g4, g5, g6].map((x) => x.done())
  for (const c of [...seoCriteria, ...geoCriteria]) c.points = Math.max(0, c.points)
  const sum = (cs: Criterion[]) => round2(cs.reduce((t, c) => t + c.points, 0))
  const tasks = [...new Set([...seoCriteria, ...geoCriteria].flatMap((c) => c.tasks))]
  return { seo: sum(seoCriteria), geo: sum(geoCriteria), criteria: { seo: seoCriteria, geo: geoCriteria }, tasks, autoAt: now.toISOString() }
}

/** Mazmuni bor tillar uchun baho (sarlavha, lead yoki matn bo‘lsa). */
export function scoreArticle(a: ScoreArticle, now: Date = new Date()): Scores {
  const out: Scores = {}
  for (const l of locales) {
    const v = a.variants[l]
    if (!v || !(trim(v.title) || trim(v.lead) || lexicalToText(v.body))) continue
    out[l] = scoreLocale(a, l, now)
  }
  return out
}
