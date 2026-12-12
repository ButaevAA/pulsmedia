import { parseCsv, recordObject, splitList } from './csv'

/**
 * GEO benchmark registri (addendum 8; PLAN.md 12.3 PR 12, GEO-05): konstantalar, Puls havolasi va brend
 * eslatmasini aniqlash, prompt va javob CSV importini tekshirish. Hammasi sof funksiyalar.
 */

export const BENCH_LOCALES = ['uz', 'ru', 'en'] as const
export type BenchLocale = (typeof BENCH_LOCALES)[number]
/** Maqsad: har tilda 100 ta tasdiqlangan prompt (jami 300). */
export const TARGET_PER_LOCALE = 100
export const TARGET_TOTAL = TARGET_PER_LOCALE * BENCH_LOCALES.length

export const PROMPT_CATEGORIES = ['banks', 'fintech', 'payments', 'islamic-finance', 'regulation', 'statistics', 'products', 'other'] as const
export const CATEGORY_LABELS: Record<(typeof PROMPT_CATEGORIES)[number], string> = {
  banks: 'Banklar',
  fintech: 'Fintex',
  payments: 'To‘lovlar',
  'islamic-finance': 'Islomiy moliya',
  regulation: 'Tartibga solish',
  statistics: 'Statistika',
  products: 'Mahsulotlar',
  other: 'Boshqa',
}
export const TEST_GROUPS = ['control', 'treatment'] as const
export const TEST_GROUP_LABELS: Record<(typeof TEST_GROUPS)[number], string> = { control: 'Nazorat (control)', treatment: 'Tajriba (treatment)' }
export const PROMPT_STATUSES = ['draft', 'approved', 'retired'] as const
export const PROMPT_STATUS_LABELS: Record<(typeof PROMPT_STATUSES)[number], string> = { draft: 'Qoralama', approved: 'Tasdiqlangan', retired: 'Ishlatilmaydi' }

export const PLATFORMS = ['chatgpt', 'gemini', 'claude', 'perplexity', 'copilot', 'other'] as const
export type Platform = (typeof PLATFORMS)[number]
export const PLATFORM_LABELS: Record<Platform, string> = {
  chatgpt: 'ChatGPT',
  gemini: 'Gemini',
  claude: 'Claude',
  perplexity: 'Perplexity',
  copilot: 'Copilot',
  other: 'Boshqa',
}
/** Platforma API’lari bu bosqichda ulanmagan (egasi byudjet/kalit bo‘yicha qaror qilmagan). */
export const API_PLATFORMS = ['chatgpt', 'gemini', 'claude', 'perplexity', 'copilot'] as const satisfies readonly Platform[]

export const RUN_SOURCES = ['manual-ui', 'api', 'import'] as const
export const RUN_SOURCE_LABELS: Record<(typeof RUN_SOURCES)[number], string> = {
  'manual-ui': 'Qo‘lda (iste’molchi UI)',
  api: 'API',
  import: 'Import (CSV)',
}

export const RESPONSE_STATUSES = ['valid', 'error', 'refused', 'no-answer'] as const
export type ResponseStatus = (typeof RESPONSE_STATUSES)[number]
export const RESPONSE_STATUS_LABELS: Record<ResponseStatus, string> = { valid: 'Yaroqli', error: 'Xato', refused: 'Rad etdi', 'no-answer': 'Javob yo‘q' }

export const REVIEW_STATES = ['unchecked', 'correct', 'incorrect'] as const
export type ReviewState = (typeof REVIEW_STATES)[number]
export const REVIEW_LABELS: Record<ReviewState, string> = { unchecked: 'Tekshirilmagan', correct: 'To‘g‘ri', incorrect: 'Noto‘g‘ri' }

export const EXCERPT_MAX = 4000
export const PROMPT_TEXT_MAX = 2000

/** Javob matnida Puls brendi: “Puls” alohida so‘z sifatida yoki pulsnotes (domen). */
export const BRAND_RE = /\bpuls\b|pulsnotes/i
export const mentionsBrand = (text: string | null | undefined) => !!text && BRAND_RE.test(text)

export const PULS_HOSTS = ['pulsnotes.uz']

/** Puls hostlari: pulsnotes.uz (+ www) va NEXT_PUBLIC_SITE_URL hosti. */
export function pulsHosts(siteUrl: string | undefined = process.env.NEXT_PUBLIC_SITE_URL): string[] {
  const hosts = new Set(PULS_HOSTS)
  try {
    if (siteUrl) hosts.add(new URL(siteUrl).hostname.toLowerCase())
  } catch {
    /* noto‘g‘ri URL — e’tiborsiz */
  }
  return [...hosts]
}

/** URL Puls sahifasimi: host (www. olib tashlanib) Puls hostlaridan biri. */
export function isPulsUrl(url: string | null | undefined, hosts: string[] = pulsHosts()): boolean {
  if (!url) return false
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '')
    return hosts.some((h) => h.replace(/^www\./, '') === host)
  } catch {
    return false
  }
}

export function isHttpUrl(v: string): boolean {
  try {
    const u = new URL(v)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

export type ImportIssue = { line: number; code: string; message: string; value?: string }

const PROMPT_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/

export type PromptRow = {
  line: number
  promptId: string
  locale: BenchLocale
  category: (typeof PROMPT_CATEGORIES)[number]
  text: string
  intent: string
  entities: string[]
  topics: string[]
  targetUrls: string[]
  testGroup: (typeof TEST_GROUPS)[number]
  status: (typeof PROMPT_STATUSES)[number]
}

export const PROMPT_COLUMNS = ['promptId', 'locale', 'category', 'text', 'intent', 'entities', 'topics', 'targetUrls', 'testGroup', 'status'] as const
const PROMPT_REQUIRED = ['promptid', 'locale', 'category', 'text']

const inList = <T extends string>(list: readonly T[], v: string): v is T => (list as readonly string[]).includes(v)

function headerIssues(header: string[], required: string[], known: readonly string[]): ImportIssue[] {
  const lower = header.map((h) => h.toLowerCase())
  const issues: ImportIssue[] = []
  for (const r of required) if (!lower.includes(r)) issues.push({ line: 1, code: 'missing-column', message: 'Majburiy ustun yo‘q', value: r })
  const knownLower = known.map((k) => k.toLowerCase())
  lower.forEach((h, i) => {
    if (h && !knownLower.includes(h)) issues.push({ line: 1, code: 'unknown-column', message: 'Noma’lum ustun', value: header[i] })
  })
  const dup = lower.filter((h, i) => h && lower.indexOf(h) !== i)
  for (const d of new Set(dup)) issues.push({ line: 1, code: 'duplicate-column', message: 'Ustun takrorlangan', value: d })
  return issues
}

export type ImportResult<T> = { ok: boolean; rows: T[]; errors: ImportIssue[]; rowCount: number }

/**
 * Prompt CSV: promptId, locale, category, text, intent, entities (slug;…), topics (slug;…), targetUrls (;…), testGroup, status.
 * Hammasi yoki hech narsa: birorta xato bo‘lsa `ok: false`. Noma’lum slug, takroriy promptId — xato.
 */
export function validatePromptCsv(csv: string, known: { organizations: Iterable<string>; topics: Iterable<string> }): ImportResult<PromptRow> {
  const orgs = new Set(known.organizations)
  const topics = new Set(known.topics)
  const t = parseCsv(csv)
  if (t.error) return { ok: false, rows: [], errors: [{ line: t.error.line, code: 'csv', message: t.error.message }], rowCount: 0 }
  const errors = headerIssues(t.header, PROMPT_REQUIRED, PROMPT_COLUMNS)
  if (!t.records.length) errors.push({ line: 1, code: 'empty', message: 'Faylda ma’lumot qatori yo‘q' })
  if (errors.length) return { ok: false, rows: [], errors, rowCount: t.records.length }
  const rows: PromptRow[] = []
  const seen = new Map<string, number>()
  for (const rec of t.records) {
    const o = recordObject(t.header, rec.cells)
    const line = rec.line
    const err = (code: string, message: string, value?: string) => errors.push({ line, code, message, value })
    if (rec.cells.length > t.header.length) err('extra-cells', 'Ustunlar soni sarlavhadan ko‘p (vergulni qo‘shtirnoqqa oling)')
    const promptId = o.promptid ?? ''
    if (!PROMPT_ID_RE.test(promptId)) err('prompt-id', 'promptId noto‘g‘ri (lotin harf, raqam, - yoki _; masalan UZ-BANK-001)', promptId)
    else if (seen.has(promptId.toUpperCase())) err('duplicate', `promptId faylda takrorlangan (${seen.get(promptId.toUpperCase())}-qatorda ham)`, promptId)
    else seen.set(promptId.toUpperCase(), line)
    const locale = (o.locale ?? '').toLowerCase()
    if (!inList(BENCH_LOCALES, locale)) err('locale', 'locale: uz, ru yoki en', o.locale)
    const category = (o.category ?? '').toLowerCase()
    if (!inList(PROMPT_CATEGORIES, category)) err('category', `category: ${PROMPT_CATEGORIES.join(', ')}`, o.category)
    const text = o.text ?? ''
    if (!text) err('text', 'Prompt matni bo‘sh')
    else if (text.length > PROMPT_TEXT_MAX) err('text', `Prompt matni ${PROMPT_TEXT_MAX} belgidan uzun`)
    const entities = splitList(o.entities)
    for (const s of entities) if (!orgs.has(s)) err('unknown-entity', 'Noma’lum tashkilot slug’i', s)
    const topicSlugs = splitList(o.topics)
    for (const s of topicSlugs) if (!topics.has(s)) err('unknown-topic', 'Noma’lum mavzu slug’i', s)
    const targetUrls = splitList(o.targeturls)
    for (const u of targetUrls) if (!isHttpUrl(u)) err('url', 'targetUrls: to‘liq http(s) URL kerak', u)
    const testGroup = (o.testgroup || 'control').toLowerCase()
    if (!inList(TEST_GROUPS, testGroup)) err('test-group', 'testGroup: control yoki treatment', o.testgroup)
    const status = (o.status || 'draft').toLowerCase()
    if (!inList(PROMPT_STATUSES, status)) err('status', 'status: draft, approved yoki retired', o.status)
    if (inList(BENCH_LOCALES, locale) && inList(PROMPT_CATEGORIES, category) && inList(TEST_GROUPS, testGroup) && inList(PROMPT_STATUSES, status)) {
      rows.push({ line, promptId: promptId.toUpperCase(), locale, category, text, intent: o.intent ?? '', entities, topics: topicSlugs, targetUrls, testGroup, status })
    }
  }
  return { ok: errors.length === 0, rows: errors.length ? [] : rows, errors, rowCount: t.records.length }
}

export type ResponseRow = {
  line: number
  promptId: string
  status: ResponseStatus
  answeredAt: string | null
  /** null — ustun bo‘sh: hook matndan aniqlaydi. */
  brandMentioned: boolean | null
  citations: string[]
  responseExcerpt: string
}

export const RESPONSE_COLUMNS = ['promptId', 'status', 'answeredAt', 'brandMentioned', 'citations', 'responseExcerpt'] as const
const RESPONSE_REQUIRED = ['promptid', 'status']

const TRUE = ['true', '1', 'yes', 'ha', 'y']
const FALSE = ['false', '0', 'no', 'yoq', 'yo‘q', "yo'q", 'n']

/** ISO sana (YYYY-MM-DD) yoki sana-vaqt; vaqt zonasi yo‘q bo‘lsa — Toshkent (UTC+5). */
export function parseIsoDate(v: string): string | null {
  const s = v.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(`${s}T12:00:00+05:00`)
    return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d.toISOString()
  }
  if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.test(s)) return null
  const withZone = /(Z|[+-]\d{2}:?\d{2})$/.test(s) ? s : `${s}+05:00`
  const d = new Date(withZone.replace(' ', 'T'))
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/**
 * Javoblar CSV (bitta run uchun): promptId, status, answeredAt, brandMentioned, citations (url;…), responseExcerpt.
 * promptId registrda bo‘lishi kerak; faylda takrorlanmaydi.
 */
export function validateResponseCsv(csv: string, known: { promptIds: Iterable<string> }): ImportResult<ResponseRow> {
  const ids = new Set([...known.promptIds].map((p) => p.toUpperCase()))
  const t = parseCsv(csv)
  if (t.error) return { ok: false, rows: [], errors: [{ line: t.error.line, code: 'csv', message: t.error.message }], rowCount: 0 }
  const errors = headerIssues(t.header, RESPONSE_REQUIRED, RESPONSE_COLUMNS)
  if (!t.records.length) errors.push({ line: 1, code: 'empty', message: 'Faylda ma’lumot qatori yo‘q' })
  if (errors.length) return { ok: false, rows: [], errors, rowCount: t.records.length }
  const rows: ResponseRow[] = []
  const seen = new Map<string, number>()
  for (const rec of t.records) {
    const o = recordObject(t.header, rec.cells)
    const line = rec.line
    const err = (code: string, message: string, value?: string) => errors.push({ line, code, message, value })
    if (rec.cells.length > t.header.length) err('extra-cells', 'Ustunlar soni sarlavhadan ko‘p (vergulni qo‘shtirnoqqa oling)')
    const promptId = (o.promptid ?? '').toUpperCase()
    if (!promptId) err('prompt-id', 'promptId bo‘sh')
    else if (!ids.has(promptId)) err('unknown-prompt', 'Registrda bunday promptId yo‘q', o.promptid)
    else if (seen.has(promptId)) err('duplicate', `promptId faylda takrorlangan (${seen.get(promptId)}-qatorda ham)`, o.promptid)
    else seen.set(promptId, line)
    const status = (o.status ?? '').toLowerCase()
    if (!inList(RESPONSE_STATUSES, status)) err('status', `status: ${RESPONSE_STATUSES.join(', ')}`, o.status)
    let answeredAt: string | null = null
    if (o.answeredat) {
      answeredAt = parseIsoDate(o.answeredat)
      if (!answeredAt) err('date', 'answeredAt: ISO sana (YYYY-MM-DD yoki YYYY-MM-DDTHH:mm)', o.answeredat)
    }
    let brandMentioned: boolean | null = null
    const bm = (o.brandmentioned ?? '').toLowerCase()
    if (bm) {
      if (TRUE.includes(bm)) brandMentioned = true
      else if (FALSE.includes(bm)) brandMentioned = false
      else err('brand', 'brandMentioned: true/false (yoki bo‘sh — matndan aniqlanadi)', o.brandmentioned)
    }
    const citations = splitList(o.citations)
    for (const u of citations) if (!isHttpUrl(u)) err('url', 'citations: to‘liq http(s) URL kerak', u)
    const excerpt = o.responseexcerpt ?? ''
    if (excerpt.length > EXCERPT_MAX) err('excerpt', `responseExcerpt ${EXCERPT_MAX} belgidan uzun`)
    if (inList(RESPONSE_STATUSES, status)) rows.push({ line, promptId, status, answeredAt, brandMentioned, citations, responseExcerpt: excerpt })
  }
  return { ok: errors.length === 0, rows: errors.length ? [] : rows, errors, rowCount: t.records.length }
}

export type CitationInput = {
  id?: string | null
  url?: string | null
  position?: number | null
  isPuls?: boolean | null
  review?: string | null
  reviewNote?: string | null
  reviewedBy?: unknown
  reviewedAt?: string | null
}

const relId = (v: unknown): number | string | null =>
  v && typeof v === 'object' ? ((v as { id?: number | string }).id ?? null) : ((v as number | string | null | undefined) ?? null)

/**
 * Citation qatorlarini normallashtirish (beforeChange hook va import): isPuls host bo‘yicha, position tartib bo‘yicha
 * (berilmagan bo‘lsa), review o‘zgarganda reviewedBy/At — joriy foydalanuvchi va vaqt; “unchecked” — tozalanadi.
 * Oldingi qator id bo‘yicha, id bo‘lmasa URL bo‘yicha topiladi (import qayta yuklanganda baho saqlanadi).
 */
export function normalizeCitations(
  next: CitationInput[],
  prev: CitationInput[],
  ctx: { userId: number | string | null; now: Date; hosts: string[] },
): CitationInput[] {
  const byId = new Map(prev.filter((p) => p.id).map((p) => [String(p.id), p]))
  const byUrl = new Map(prev.filter((p) => p.url).map((p) => [String(p.url), p]))
  return next.map((c, i) => {
    const old = (c.id && byId.get(String(c.id))) || (c.url ? byUrl.get(String(c.url)) : undefined)
    const review = (inList(REVIEW_STATES, String(c.review ?? '')) ? c.review : 'unchecked') as ReviewState
    let reviewedBy = relId(old?.reviewedBy)
    let reviewedAt = old?.reviewedAt ?? null
    if (review === 'unchecked') {
      reviewedBy = null
      reviewedAt = null
    } else if (!old || (old.review ?? 'unchecked') !== review) {
      reviewedBy = ctx.userId
      reviewedAt = ctx.now.toISOString()
    }
    return {
      ...c,
      url: (c.url ?? '').trim(),
      position: c.position ?? i + 1,
      isPuls: isPulsUrl(c.url, ctx.hosts),
      review,
      reviewedBy,
      reviewedAt,
    }
  })
}
