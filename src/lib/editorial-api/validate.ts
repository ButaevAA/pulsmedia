/**
 * Nashr API’si: so‘rov tanasini tekshirish (sof modul, unit testlar).
 *  - `parseArticleInput` — tur va format (create / patch). Qoralama to‘liq bo‘lishi shart emas.
 *  - `publishProblems`   — nashrdan oldingi to‘liqlik: uch til, majburiy maydonlar, birlamchi manba, muqova yozuvi.
 * Bazadagi mavjudlik (muallif, teg, media) — articles.ts da.
 */
import { contentFormats } from '../content'
import { SECTION_KEYS } from '../routes'
import { slugify } from '../slugify'
import type { FieldError } from './errors'
import { markdownIssues } from './markdown-safety'

export const LANGS = ['uz', 'ru', 'en'] as const
export type Lang = (typeof LANGS)[number]

export const FORMATS = contentFormats.map((f) => f.value) as string[]
export const GEO_COVERAGE = ['uzbekistan', 'central-asia', 'cis', 'global'] as const
export const SOURCE_KINDS = ['primary', 'secondary'] as const
export const CLAIM_TYPES = ['fact', 'calculation', 'estimate', 'forecast'] as const

export const LIMITS = {
  title: 200,
  lead: 600,
  keyPoint: 300,
  keyPointsMax: 8,
  body: 100_000,
  slug: 96,
  seoTitle: 120,
  metaDescription: 320,
  ogTitle: 200,
  ogDescription: 320,
  keyword: 80,
  keywordsMax: 15,
  intent: 300,
  tagsMax: 10,
  orgsMax: 10,
  sourcesMax: 20,
  factsMax: 20,
  sourceName: 200,
  url: 2000,
} as const

export type TranslationInput = {
  title?: string
  lead?: string
  key_points?: string[]
  body_markdown?: string
  slug?: string
  seo_title?: string
  meta_description?: string
  og_title?: string
  og_description?: string
  keywords?: string[]
  intent?: string | null
}

export type SourceInput = { url: string; name: string; published_at?: string | null; kind?: 'primary' | 'secondary' | null }
export type FactInput = {
  claim: Partial<Record<Lang, string>>
  claim_type?: (typeof CLAIM_TYPES)[number]
  value?: number | null
  unit?: string | null
  currency?: string | null
  period?: string | null
  source_url?: string | null
  locator?: string | null
  event_date?: string | null
  verified?: boolean
}

export type ArticleInput = {
  category?: string
  format?: string
  author_id?: number | string
  tags?: string[]
  organizations?: string[]
  event_date?: string | null
  geo_coverage?: (typeof GEO_COVERAGE)[number] | null
  cover_media_id?: number | null
  sources?: SourceInput[]
  facts?: FactInput[]
  translations?: Partial<Record<Lang, TranslationInput>>
}

const TOP_KEYS = ['category', 'format', 'author_id', 'tags', 'organizations', 'event_date', 'geo_coverage', 'cover_media_id', 'sources', 'facts', 'translations'] as const
const TR_KEYS = ['title', 'lead', 'key_points', 'body_markdown', 'slug', 'seo_title', 'meta_description', 'og_title', 'og_description', 'keywords', 'intent'] as const

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const isDate = (v: unknown): v is string => typeof v === 'string' && DATE_RE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v)
export const isHttpUrl = (v: unknown): v is string => {
  if (typeof v !== 'string' || v.length > LIMITS.url) return false
  try {
    const u = new URL(v)
    return (u.protocol === 'https:' || u.protocol === 'http:') && !!u.hostname && !u.username && !u.password
  } catch {
    return false
  }
}
export const isSlug = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= LIMITS.slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v) && slugify(v) === v

/** Bo‘sh joylar va boshqaruv belgilarini tozalash (yangi qator matnda qoladi). */
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()

type Ctx = { errors: FieldError[] }
const err = (c: Ctx, field: string, code: string, message: string, locale?: Lang) => c.errors.push({ field, code, message, ...(locale ? { locale } : {}) })

function str(c: Ctx, v: unknown, field: string, max: number, locale?: Lang, opts: { nullable?: boolean } = {}): string | null | undefined {
  if (v === undefined) return undefined
  if (v === null) {
    if (opts.nullable) return null
    err(c, field, 'invalid_type', 'Must be a string.', locale)
    return undefined
  }
  if (typeof v !== 'string') return (err(c, field, 'invalid_type', 'Must be a string.', locale), undefined)
  const s = clean(v)
  if (s.length > max) return (err(c, field, 'too_long', `Must be at most ${max} characters (got ${s.length}).`, locale), undefined)
  return s
}

function strList(c: Ctx, v: unknown, field: string, maxItems: number, maxLen: number, locale?: Lang): string[] | undefined {
  if (v === undefined) return undefined
  if (!Array.isArray(v)) return (err(c, field, 'invalid_type', 'Must be an array of strings.', locale), undefined)
  if (v.length > maxItems) return (err(c, field, 'too_many', `At most ${maxItems} items.`, locale), undefined)
  const out: string[] = []
  v.forEach((x, i) => {
    const s = str(c, x, `${field}[${i}]`, maxLen, locale)
    if (s === '') err(c, `${field}[${i}]`, 'empty', 'Must not be empty.', locale)
    else if (typeof s === 'string') out.push(s)
  })
  return out
}

function slugList(c: Ctx, v: unknown, field: string, maxItems: number): string[] | undefined {
  if (v === undefined) return undefined
  if (!Array.isArray(v)) return (err(c, field, 'invalid_type', 'Must be an array of slugs.'), undefined)
  if (v.length > maxItems) return (err(c, field, 'too_many', `At most ${maxItems} items.`), undefined)
  const out: string[] = []
  v.forEach((x, i) => (typeof x === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x) ? out.push(x) : err(c, `${field}[${i}]`, 'invalid_slug', 'Must be an existing slug (lowercase latin letters, digits, hyphens).')))
  return [...new Set(out)]
}

function date(c: Ctx, v: unknown, field: string): string | null | undefined {
  if (v === undefined || v === null) return v as null | undefined
  if (!isDate(v)) return (err(c, field, 'invalid_date', 'Must be a date in YYYY-MM-DD format.'), undefined)
  return v
}

function translation(c: Ctx, l: Lang, v: unknown): TranslationInput | undefined {
  const base = `translations.${l}`
  if (!isObj(v)) return (err(c, base, 'invalid_type', 'Must be an object.', l), undefined)
  for (const k of Object.keys(v)) if (!(TR_KEYS as readonly string[]).includes(k)) err(c, `${base}.${k}`, 'unknown_field', `Unknown field. Allowed: ${TR_KEYS.join(', ')}.`, l)
  const t: TranslationInput = {}
  const set = <K extends keyof TranslationInput>(k: K, val: TranslationInput[K] | undefined) => {
    if (val !== undefined) t[k] = val
  }
  set('title', str(c, v.title, `${base}.title`, LIMITS.title, l) ?? undefined)
  set('lead', str(c, v.lead, `${base}.lead`, LIMITS.lead, l) ?? undefined)
  set('key_points', strList(c, v.key_points, `${base}.key_points`, LIMITS.keyPointsMax, LIMITS.keyPoint, l))
  const body = str(c, v.body_markdown, `${base}.body_markdown`, LIMITS.body, l)
  if (typeof body === 'string') {
    for (const i of markdownIssues(body)) err(c, `${base}.body_markdown`, i.code, i.message, l)
    t.body_markdown = body
  }
  if (v.slug !== undefined) {
    if (isSlug(v.slug)) t.slug = v.slug
    else err(c, `${base}.slug`, 'invalid_slug', `Slug must be lowercase ASCII words joined by single hyphens, at most ${LIMITS.slug} characters (suggestion: “${slugify(String(v.slug ?? ''))}”).`, l)
  }
  set('seo_title', str(c, v.seo_title, `${base}.seo_title`, LIMITS.seoTitle, l) ?? undefined)
  set('meta_description', str(c, v.meta_description, `${base}.meta_description`, LIMITS.metaDescription, l) ?? undefined)
  set('og_title', str(c, v.og_title, `${base}.og_title`, LIMITS.ogTitle, l) ?? undefined)
  set('og_description', str(c, v.og_description, `${base}.og_description`, LIMITS.ogDescription, l) ?? undefined)
  set('keywords', strList(c, v.keywords, `${base}.keywords`, LIMITS.keywordsMax, LIMITS.keyword, l))
  set('intent', str(c, v.intent, `${base}.intent`, LIMITS.intent, l, { nullable: true }))
  return t
}

function sources(c: Ctx, v: unknown): SourceInput[] | undefined {
  if (v === undefined) return undefined
  if (!Array.isArray(v)) return (err(c, 'sources', 'invalid_type', 'Must be an array.'), undefined)
  if (v.length > LIMITS.sourcesMax) return (err(c, 'sources', 'too_many', `At most ${LIMITS.sourcesMax} sources.`), undefined)
  const out: SourceInput[] = []
  v.forEach((s, i) => {
    const f = `sources[${i}]`
    if (!isObj(s)) return err(c, f, 'invalid_type', 'Must be an object with url, name, published_at, kind.')
    for (const k of Object.keys(s)) if (!['url', 'name', 'published_at', 'kind'].includes(k)) err(c, `${f}.${k}`, 'unknown_field', 'Unknown field. Allowed: url, name, published_at, kind.')
    if (!isHttpUrl(s.url)) err(c, `${f}.url`, 'invalid_url', 'Must be an absolute http(s) URL.')
    const name = str(c, s.name, `${f}.name`, LIMITS.sourceName)
    if (!name) err(c, `${f}.name`, 'required', 'Source name is required.')
    const published = date(c, s.published_at, `${f}.published_at`)
    if (s.kind !== undefined && s.kind !== null && !(SOURCE_KINDS as readonly unknown[]).includes(s.kind)) err(c, `${f}.kind`, 'invalid_value', 'Must be “primary” or “secondary”.')
    if (isHttpUrl(s.url) && name) out.push({ url: s.url, name, published_at: published ?? null, kind: (s.kind as SourceInput['kind']) ?? null })
  })
  return out
}

function facts(c: Ctx, v: unknown): FactInput[] | undefined {
  if (v === undefined) return undefined
  if (!Array.isArray(v)) return (err(c, 'facts', 'invalid_type', 'Must be an array.'), undefined)
  if (v.length > LIMITS.factsMax) return (err(c, 'facts', 'too_many', `At most ${LIMITS.factsMax} facts.`), undefined)
  const out: FactInput[] = []
  const allowed = ['claim', 'claim_type', 'value', 'unit', 'currency', 'period', 'source_url', 'locator', 'event_date', 'verified']
  v.forEach((x, i) => {
    const f = `facts[${i}]`
    if (!isObj(x)) return err(c, f, 'invalid_type', 'Must be an object.')
    for (const k of Object.keys(x)) if (!allowed.includes(k)) err(c, `${f}.${k}`, 'unknown_field', `Unknown field. Allowed: ${allowed.join(', ')}.`)
    const claim: Partial<Record<Lang, string>> = {}
    if (!isObj(x.claim)) err(c, `${f}.claim`, 'invalid_type', 'Must be an object { uz, ru, en }.')
    else for (const l of LANGS) {
      const s = str(c, x.claim[l], `${f}.claim.${l}`, 300, l)
      if (s) claim[l] = s
    }
    if (x.claim_type !== undefined && !(CLAIM_TYPES as readonly unknown[]).includes(x.claim_type)) err(c, `${f}.claim_type`, 'invalid_value', `Must be one of ${CLAIM_TYPES.join(', ')}.`)
    if (x.value !== undefined && x.value !== null && (typeof x.value !== 'number' || !Number.isFinite(x.value))) err(c, `${f}.value`, 'invalid_type', 'Must be a number.')
    if (x.source_url !== undefined && x.source_url !== null && !isHttpUrl(x.source_url)) err(c, `${f}.source_url`, 'invalid_url', 'Must be an absolute http(s) URL.')
    if (x.verified !== undefined && typeof x.verified !== 'boolean') err(c, `${f}.verified`, 'invalid_type', 'Must be a boolean.')
    out.push({
      claim,
      claim_type: (x.claim_type as FactInput['claim_type']) ?? 'fact',
      value: typeof x.value === 'number' ? x.value : null,
      unit: str(c, x.unit, `${f}.unit`, 40, undefined, { nullable: true }) ?? null,
      currency: str(c, x.currency, `${f}.currency`, 3, undefined, { nullable: true }) ?? null,
      period: str(c, x.period, `${f}.period`, 80, undefined, { nullable: true }) ?? null,
      source_url: typeof x.source_url === 'string' ? x.source_url : null,
      locator: str(c, x.locator, `${f}.locator`, 200, undefined, { nullable: true }) ?? null,
      event_date: date(c, x.event_date, `${f}.event_date`) ?? null,
      verified: x.verified === true,
    })
  })
  return out
}

/**
 * Tanani tekshiradi va normallashtiradi. `create`: kamida bitta til sarlavha bilan; `patch`: kamida bitta maydon.
 * Xatolar — maydon va til bilan (422).
 */
export function parseArticleInput(body: unknown, mode: 'create' | 'patch'): { value: ArticleInput; errors: FieldError[] } {
  const c: Ctx = { errors: [] }
  const value: ArticleInput = {}
  if (!isObj(body)) return { value, errors: [{ field: '(body)', code: 'invalid_type', message: 'Request body must be a JSON object.' }] }
  for (const k of Object.keys(body)) if (!(TOP_KEYS as readonly string[]).includes(k)) err(c, k, 'unknown_field', `Unknown field. Allowed: ${TOP_KEYS.join(', ')}.`)

  if (body.category !== undefined) {
    if ((SECTION_KEYS as readonly unknown[]).includes(body.category)) value.category = body.category as string
    else err(c, 'category', 'invalid_value', `Must be one of ${SECTION_KEYS.join(', ')}.`)
  }
  if (body.format !== undefined) {
    if (FORMATS.includes(body.format as string)) value.format = body.format as string
    else err(c, 'format', 'invalid_value', `Must be one of ${FORMATS.join(', ')}.`)
  }
  if (body.author_id !== undefined) {
    const a = body.author_id
    if ((typeof a === 'number' && Number.isInteger(a) && a > 0) || (typeof a === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a))) value.author_id = a
    else err(c, 'author_id', 'invalid_value', 'Must be an existing CMS author id (number) or author slug (e.g. “puls-tahririyati”).')
  }
  const tags = slugList(c, body.tags, 'tags', LIMITS.tagsMax)
  if (tags) value.tags = tags
  const orgs = slugList(c, body.organizations, 'organizations', LIMITS.orgsMax)
  if (orgs) value.organizations = orgs
  const ev = date(c, body.event_date, 'event_date')
  if (ev !== undefined) value.event_date = ev
  if (body.geo_coverage !== undefined) {
    if (body.geo_coverage === null || (GEO_COVERAGE as readonly unknown[]).includes(body.geo_coverage)) value.geo_coverage = body.geo_coverage as ArticleInput['geo_coverage']
    else err(c, 'geo_coverage', 'invalid_value', `Must be one of ${GEO_COVERAGE.join(', ')}.`)
  }
  if (body.cover_media_id !== undefined) {
    const m = body.cover_media_id
    if (m === null || (typeof m === 'number' && Number.isInteger(m) && m > 0)) value.cover_media_id = m as number | null
    else err(c, 'cover_media_id', 'invalid_value', 'Must be a media_id returned by POST /media.')
  }
  const src = sources(c, body.sources)
  if (src) value.sources = src
  const fc = facts(c, body.facts)
  if (fc) value.facts = fc

  if (body.translations !== undefined) {
    if (!isObj(body.translations)) err(c, 'translations', 'invalid_type', 'Must be an object with uz, ru, en.')
    else {
      value.translations = {}
      for (const k of Object.keys(body.translations)) {
        if (!(LANGS as readonly string[]).includes(k)) {
          err(c, `translations.${k}`, 'unknown_locale', 'Allowed locales: uz, ru, en.')
          continue
        }
        const t = translation(c, k as Lang, body.translations[k])
        if (t) value.translations[k as Lang] = t
      }
    }
  }

  if (mode === 'create' && !LANGS.some((l) => value.translations?.[l]?.title)) {
    if (!c.errors.some((e) => e.field.startsWith('translations'))) err(c, 'translations', 'required', 'A draft needs at least one translation with a title (normally uz, ru and en together).')
  }
  if (mode === 'patch' && !Object.keys(body).length) err(c, '(body)', 'empty', 'Nothing to update.')
  // Bir xil slug ikki tilda: sahifalar /uz/…/slug/ va /ru/…/slug/ — ruxsat; lekin bir til ichida — bazada tekshiriladi.
  return { value, errors: c.errors }
}

/* ───────── nashrdan oldingi to‘liqlik ───────── */

/** Saqlangan material holati (API shaklida) — articles.ts serializatsiyasidan. */
export type StoredArticle = {
  category: string | null
  format: string | null
  author_ids: Array<number | string>
  tags: string[]
  sources: SourceInput[]
  cover: StoredCover | null
  translations: Record<Lang, Required<Omit<TranslationInput, 'intent'>> & { intent: string | null }>
  publish_exception: boolean
}

export type StoredCover = {
  id: number | string
  image_kind: string | null
  source_url: string | null
  credit: string | null
  alt: Partial<Record<Lang, string | null>>
  caption: Partial<Record<Lang, string | null>>
  is_ai_illustration: boolean
  provenance: { checked_by: string | null; checked_at: string | null; usage_basis: string | null }
}

export const REQUIRED_TRANSLATION_FIELDS = ['title', 'lead', 'key_points', 'body_markdown', 'slug', 'seo_title', 'meta_description', 'og_title', 'og_description', 'keywords'] as const

const filled = (v: unknown) => (Array.isArray(v) ? v.some((x) => typeof x === 'string' && x.trim()) : typeof v === 'string' && !!v.trim())

/** Bitta tilning yetishmayotgan majburiy maydonlari. */
export function missingTranslationFields(t: Partial<TranslationInput> | undefined | null): string[] {
  const out: string[] = REQUIRED_TRANSLATION_FIELDS.filter((k) => !filled(t?.[k]))
  if (t?.key_points && t.key_points.filter((x) => x.trim()).length < 2 && !out.includes('key_points')) out.push('key_points')
  return out
}

/** Muqova yozuvi to‘liqmi (AI yoki manbasiz surat nashrga o‘tmaydi). */
export function coverProblems(cover: StoredCover | null, field = 'cover_media_id'): FieldError[] {
  if (!cover) return [{ field, code: 'required', message: 'A real cover photo is required (upload via POST /media).' }]
  const out: FieldError[] = []
  const f = (sub: string, code: string, message: string, locale?: Lang) => out.push({ field: `cover.${sub}`, code, message, ...(locale ? { locale } : {}) })
  if (cover.is_ai_illustration) f('is_ai_illustration', 'ai_image_not_allowed', 'AI-generated illustrations cannot be published through the API.')
  if (cover.image_kind !== 'event_photo' && cover.image_kind !== 'archive_photo') f('image_kind', 'required', 'image_kind must be event_photo or archive_photo.')
  if (!isHttpUrl(cover.source_url)) f('source_url', 'required', 'The photo needs a source_url.')
  if (!cover.credit?.trim()) f('credit', 'required', 'The photo needs a credit.')
  for (const l of LANGS) {
    if (!cover.alt[l]?.trim()) f('alt', 'required', 'Alt text is required in every language.', l)
    if (!cover.caption[l]?.trim()) f('caption', 'required', 'Caption is required in every language (what the photo shows + “Foto: …”).', l)
  }
  if (!cover.provenance.checked_by?.trim()) f('provenance.checked_by', 'required', 'Record who on the editorial team checked where the photo comes from.')
  if (!cover.provenance.checked_at) f('provenance.checked_at', 'required', 'Record when the photo provenance was checked.')
  if (!cover.provenance.usage_basis?.trim()) f('provenance.usage_basis', 'required', 'Record the basis for using the photo (licence, agreement, press material, own photo).')
  return out
}

/** Nashr shartlari: uch til, majburiy maydonlar, birlamchi manba, muqova yozuvi. Bo‘sh ro‘yxat — tayyor. */
export function publishProblems(a: StoredArticle): FieldError[] {
  const out: FieldError[] = []
  if (!a.category) out.push({ field: 'category', code: 'required', message: 'Category is required.' })
  if (!a.format) out.push({ field: 'format', code: 'required', message: 'Format is required.' })
  if (!a.author_ids.length) out.push({ field: 'author_id', code: 'required', message: 'Author is required (existing CMS author).' })
  if (!a.tags.length) out.push({ field: 'tags', code: 'required', message: 'At least one tag (existing topic slug) is required.' })
  if (!a.sources.some((s) => s.kind === 'primary' && isHttpUrl(s.url) && s.name?.trim())) {
    out.push({ field: 'sources', code: 'primary_source_required', message: 'At least one source with kind “primary”, a name and an http(s) URL is required.' })
  }
  if (a.publish_exception) out.push({ field: 'publish_exception', code: 'not_allowed', message: 'This draft has a CMS “publish without all languages” exception; the API only publishes all three languages together.' })
  for (const l of LANGS) for (const k of missingTranslationFields(a.translations[l])) out.push({ field: `translations.${l}.${k}`, locale: l, code: 'required', message: 'Required for publishing.' })
  out.push(...coverProblems(a.cover))
  return out
}
