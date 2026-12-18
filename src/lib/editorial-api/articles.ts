import 'server-only'

import { convertLexicalToMarkdown, convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { APIError, commitTransaction, createLocalReq, initTransaction, killTransaction, type Payload, type PayloadRequest } from 'payload'

import { articlePath } from '../../hooks/articles'
import { actingUser } from './auth'
import { EditorialError, validationError, type FieldError } from './errors'
import type { Ctx } from './handler'
import { readMedia, serializeMedia } from './media'
import { LANGS, missingTranslationFields, publishProblems, type ArticleInput, type Lang, type SourceInput, type StoredArticle, type StoredCover, type TranslationInput } from './validate'

/**
 * FR-02 — material: bitta umumiy yozuv (CMS “articles”) + uz/ru/en variantlari (Payload localization).
 * Ikkinchi maqolalar bazasi yo‘q: API mavjud CMS hook’lari (tayyorlik, uch til qoidasi, SEO/GEO gate, audit, kesh)
 * orqali yozadi. Qoralama hech qachon avtomatik nashr qilinmaydi.
 */

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')
type Loc<T> = Partial<Record<Lang, T>>

let editorConfigPromise: ReturnType<typeof editorConfigFactory.default> | null = null
const editorConfig = (payload: Payload) => (editorConfigPromise ??= editorConfigFactory.default({ config: payload.config }))

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))
const pick = <T>(v: unknown, l: Lang): T | undefined => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, T>)[l] : undefined)

/* ───────── bog‘lanishlarni topish (422: mavjud emas) ───────── */

type Refs = { sectionId?: number; sectionKey?: string; authorIds?: number[]; topicIds?: number[]; orgIds?: number[]; coverId?: number | null }

async function resolveRefs(payload: Payload, input: ArticleInput): Promise<Refs> {
  const errors: FieldError[] = []
  const refs: Refs = {}
  const one = async (collection: 'sections' | 'authors' | 'topics' | 'organizations', field: string, value: string | number) => {
    const where = typeof value === 'number' ? { id: { equals: value } } : { [field]: { equals: value } }
    const r = await payload.find({ collection, where: where as never, locale: 'uz', limit: 1, depth: 0, overrideAccess: true })
    return r.docs[0] as { id: number; key?: string } | undefined
  }
  if (input.category) {
    const s = await one('sections', 'key', input.category)
    if (!s) errors.push({ field: 'category', code: 'not_found', message: 'Section is not configured in the CMS.' })
    else Object.assign(refs, { sectionId: s.id, sectionKey: s.key })
  }
  if (input.author_id !== undefined) {
    const a = await one('authors', 'slug', input.author_id)
    if (!a) errors.push({ field: 'author_id', code: 'not_found', message: 'Unknown author: choose an existing CMS author profile (id or slug).' })
    else refs.authorIds = [a.id]
  }
  if (input.tags) {
    refs.topicIds = []
    for (const [i, t] of input.tags.entries()) {
      const d = await one('topics', 'slug', t)
      if (!d) errors.push({ field: `tags[${i}]`, code: 'not_found', message: `Unknown tag “${t}”: use an existing topic slug.` })
      else refs.topicIds.push(d.id)
    }
  }
  if (input.organizations) {
    refs.orgIds = []
    for (const [i, o] of input.organizations.entries()) {
      const d = await one('organizations', 'slug', o)
      if (!d) errors.push({ field: `organizations[${i}]`, code: 'not_found', message: `Unknown organization “${o}”: use an existing organization slug.` })
      else refs.orgIds.push(d.id)
    }
  }
  if (input.cover_media_id !== undefined) {
    if (input.cover_media_id === null) refs.coverId = null
    else {
      const m = await readMedia(payload, input.cover_media_id)
      if (!m) errors.push({ field: 'cover_media_id', code: 'not_found', message: 'Unknown media_id.' })
      else refs.coverId = m.id
    }
  }
  if (errors.length) throw validationError(errors)
  return refs
}

/* ───────── API → CMS maydonlari ───────── */

function sharedData(input: ArticleInput, refs: Refs): Record<string, unknown> {
  const d: Record<string, unknown> = {}
  if (refs.sectionId) d.section = refs.sectionId
  if (input.format) d.format = input.format
  if (refs.authorIds) d.authors = refs.authorIds
  if (refs.topicIds) d.topics = refs.topicIds
  if (refs.orgIds) {
    d.organizations = refs.orgIds
    d.targetEntities = refs.orgIds.slice(0, 1)
    d.relatedEntities = refs.orgIds.slice(1)
  }
  if (input.event_date !== undefined) d.eventDate = input.event_date ? `${input.event_date}T00:00:00.000Z` : null
  if (input.geo_coverage !== undefined) d.geoCoverage = input.geo_coverage
  if (refs.coverId !== undefined) d.cover = refs.coverId
  if (input.sources) d.sources = input.sources.map((s) => ({ name: s.name, url: s.url, kind: s.kind ?? undefined, publishedAt: s.published_at ? `${s.published_at}T00:00:00.000Z` : null }))
  return d
}

async function variantData(payload: Payload, t: TranslationInput | undefined, full: TranslationInput | undefined): Promise<Record<string, unknown>> {
  const d: Record<string, unknown> = {}
  if (!t) return d
  if (t.title !== undefined) d.title = t.title
  if (t.lead !== undefined) d.lead = t.lead
  if (t.key_points !== undefined) d.keyPoints = t.key_points.map((text) => ({ text }))
  if (t.body_markdown !== undefined) d.body = convertMarkdownToLexical({ editorConfig: await editorConfig(payload), markdown: t.body_markdown })
  if (t.slug !== undefined) d.slug = t.slug
  if (t.seo_title !== undefined) d.seoTitle = t.seo_title
  if (t.meta_description !== undefined) d.seoDescription = t.meta_description
  if (t.og_title !== undefined) d.ogTitle = t.og_title
  if (t.og_description !== undefined) d.ogDescription = t.og_description
  if (t.keywords !== undefined) d.keywords = t.keywords.map((value) => ({ value }))
  if (t.intent !== undefined) d.intent = t.intent
  // Til holati: hamma majburiy maydon to‘liq — “Tayyor”, aks holda “Draft”. Nashr baribir uch tilni birga talab qiladi.
  d.translationStatus = missingTranslationFields(full).length ? 'draft' : 'ready'
  return d
}

/** Faktlar: umumiy massiv, `claim` har tilda (import skripti bilan bir xil usul: qator id’lari saqlanadi). */
function factsData(input: ArticleInput, l: Lang, prevIds?: Array<string | undefined>) {
  return (input.facts ?? []).map((f, i) => ({
    id: prevIds?.[i],
    claim: f.claim[l] ?? f.claim.uz ?? '',
    claimType: f.claim_type ?? 'fact',
    value: f.value ?? null,
    unit: f.unit ?? null,
    currency: f.currency ?? null,
    period: f.period ?? null,
    sourceUrl: f.source_url ?? null,
    locator: f.locator ?? null,
    eventDate: f.event_date ? `${f.event_date}T00:00:00.000Z` : null,
    verified: !!f.verified,
  }))
}

/* ───────── o‘qish va serializatsiya ───────── */

type Full = Record<string, unknown> & { id: number; _status?: string; createdBy?: unknown; firstPublishedAt?: string | null; publishedAt?: string | null; updatedAt?: string; createdAt?: string }

async function loadFull(payload: Payload, id: number): Promise<Full | null> {
  return (await payload.findByID({ collection: 'articles', id, locale: 'all', draft: true, depth: 1, overrideAccess: true }).catch(() => null)) as Full | null
}

/** Asosiy jadval (saytdagi holat): draft:false — oxirgi nashr qilingan versiya yoki hech qachon nashr qilinmagan draft. */
async function loadMain(payload: Payload, id: number) {
  return (await payload.db.findOne({ collection: 'articles', where: { id: { equals: id } }, locale: 'all' })) as (Record<string, unknown> & { _status?: string; liveLocales?: string[]; slug?: Loc<string>; publishedAt?: string | null; firstPublishedAt?: string | null; section?: unknown }) | null
}

/** Faqat shu servis hisobi yaratgan material (boshqasi — 404, mavjudligi oshkor qilinmaydi). */
async function loadOwn(ctx: Ctx, rawId: string): Promise<Full> {
  const id = Number(rawId)
  if (!Number.isInteger(id) || id <= 0) throw new EditorialError(404, 'not_found', 'Article not found.')
  const doc = await loadFull(ctx.payload, id)
  if (!doc || idOf(doc.createdBy) !== ctx.client.serviceUser.id) throw new EditorialError(404, 'not_found', 'Article not found.')
  return doc
}

const isPublishedEver = (doc: Full, main: Awaited<ReturnType<typeof loadMain>>) => main?._status === 'published' || !!doc.firstPublishedAt || !!main?.firstPublishedAt

async function toStored(payload: Payload, doc: Full): Promise<StoredArticle & { translationsMd: Record<Lang, TranslationInput & { status: string }> }> {
  const ec = await editorConfig(payload)
  const translations = {} as StoredArticle['translations']
  const translationsMd = {} as Record<Lang, TranslationInput & { status: string }>
  for (const l of LANGS) {
    const body = pick<unknown>(doc.body, l)
    let md = ''
    try {
      md = body ? convertLexicalToMarkdown({ data: body as never, editorConfig: ec }).trim() : ''
    } catch {
      md = ''
    }
    const t = {
      title: pick<string>(doc.title, l) ?? '',
      lead: pick<string>(doc.lead, l) ?? '',
      key_points: (pick<Array<{ text?: string }>>(doc.keyPoints, l) ?? []).map((k) => k.text ?? '').filter(Boolean),
      body_markdown: md,
      slug: pick<string>(doc.slug, l) ?? '',
      seo_title: pick<string>(doc.seoTitle, l) ?? '',
      meta_description: pick<string>(doc.seoDescription, l) ?? '',
      og_title: pick<string>(doc.ogTitle, l) ?? '',
      og_description: pick<string>(doc.ogDescription, l) ?? '',
      keywords: (pick<Array<{ value?: string }>>(doc.keywords, l) ?? []).map((k) => k.value ?? '').filter(Boolean),
      intent: pick<string>(doc.intent, l) ?? null,
    }
    translations[l] = t
    translationsMd[l] = { ...t, status: pick<string>(doc.translationStatus, l) ?? 'missing' }
  }
  const section = doc.section && typeof doc.section === 'object' ? (doc.section as { key?: string }) : null
  const coverId = doc.cover ? idOf(doc.cover) : null
  const m = coverId ? await readMedia(payload, coverId) : null
  const cover: StoredCover | null = m
    ? {
        id: m.id,
        image_kind: m.imageKind ?? null,
        source_url: m.sourceUrl ?? null,
        credit: m.credit ?? null,
        alt: (m.alt && typeof m.alt === 'object' ? m.alt : {}) as StoredCover['alt'],
        caption: (m.caption && typeof m.caption === 'object' ? m.caption : {}) as StoredCover['caption'],
        is_ai_illustration: !!m.isAIIllustration,
        provenance: { checked_by: m.provenance?.checkedBy ?? null, checked_at: m.provenance?.checkedAt ?? null, usage_basis: m.provenance?.usageBasis ?? null },
      }
    : null
  const rel = (v: unknown) => (Array.isArray(v) ? v : []) as Array<Record<string, unknown> | number>
  return {
    category: section?.key ?? null,
    format: (doc.format as string) ?? null,
    author_ids: rel(doc.authors).map((a) => (typeof a === 'object' ? ((a.slug as string) ?? (a.id as number)) : a)),
    tags: rel(doc.topics).map((t) => (typeof t === 'object' ? (pick<string>(t.slug, 'uz') ?? (t.slug as string)) : String(t))).filter(Boolean),
    sources: rel(doc.sources).map((s) => {
      const o = s as Record<string, unknown>
      return { url: o.url as string, name: o.name as string, published_at: o.publishedAt ? String(o.publishedAt).slice(0, 10) : null, kind: (o.kind as SourceInput['kind']) ?? null }
    }),
    cover,
    translations,
    translationsMd,
    publish_exception: !!(doc.publishException as { enabled?: boolean } | undefined)?.enabled,
  }
}

type ReadinessJson = { status?: string; blocking?: Array<{ code: string; locale?: Lang; message: string }>; warnings?: Array<{ code: string; locale?: Lang; message: string }>; scores?: Record<string, { seo: number; geo: number; tasks: string[] }> }

function readinessOut(r: ReadinessJson | undefined, opts: { dropWorkflow?: boolean } = {}) {
  if (!r) return null
  const keep = (i: { code: string }) => !(opts.dropWorkflow && i.code === 'workflow')
  const blocking = (r.blocking ?? []).filter(keep)
  // Qoralamada “tasdiqlanmagan” sababi chiqarilmaydi (API nashrda o‘zi tasdiqlaydi) — holat qolganlaridan.
  const status = opts.dropWorkflow ? (blocking.length ? 'fix' : r.warnings?.length ? 'review' : 'ready') : (r.status ?? null)
  return {
    status,
    blocking: blocking.map((i) => ({ code: i.code, locale: i.locale ?? null, message: i.message })),
    warnings: (r.warnings ?? []).map((i) => ({ code: i.code, locale: i.locale ?? null, message: i.message })),
    scores: Object.fromEntries(Object.entries(r.scores ?? {}).map(([l, s]) => [l, { seo: s.seo, geo: s.geo, tasks: s.tasks }])),
    note: 'CMS quality gate: each language needs SEO ≥ 9 and GEO ≥ 9 to publish. Tasks list what to improve.',
  }
}

export const cmsEditUrl = (id: number | string) => `${SITE}/admin/collections/articles/${id}`

function publicUrls(sectionKey: string | undefined, slugs: Loc<string> | undefined, live: string[]) {
  return Object.fromEntries(LANGS.map((l) => [l, live.includes(l) ? (articlePath(l, sectionKey, slugs?.[l]) ? SITE + articlePath(l, sectionKey, slugs?.[l]) : null) : null])) as Record<Lang, string | null>
}

async function sectionKeyOf(payload: Payload, section: unknown): Promise<string | undefined> {
  if (section && typeof section === 'object' && 'key' in section) return (section as { key: string }).key
  if (!section) return undefined
  const s = await payload.findByID({ collection: 'sections', id: section as number, depth: 0, overrideAccess: true }).catch(() => null)
  return (s as { key?: string } | null)?.key
}

export async function serializeArticle(ctx: Ctx, doc: Full, opts: { checkPages?: boolean } = {}) {
  const stored = await toStored(ctx.payload, doc)
  const main = await loadMain(ctx.payload, doc.id)
  const published = main?._status === 'published'
  const sectionKey = await sectionKeyOf(ctx.payload, main?.section)
  const live = published ? ((main?.liveLocales as string[] | undefined) ?? []) : []
  const urls = publicUrls(sectionKey, main?.slug, live)
  const pages = opts.checkPages && published ? await checkPages(ctx, urls) : undefined
  const hasDraftChanges = published && doc.updatedAt && main?.updatedAt && String(doc.updatedAt) !== String(main.updatedAt)
  return {
    id: doc.id,
    status: published ? 'published' : 'draft',
    ...(hasDraftChanges ? { has_unpublished_changes: true } : {}),
    published_at: published ? ((main?.publishedAt as string) ?? null) : null,
    created_at: doc.createdAt ?? null,
    updated_at: doc.updatedAt ?? null,
    cms_edit_url: cmsEditUrl(doc.id),
    urls,
    ...(pages ? { pages } : {}),
    category: stored.category,
    format: stored.format,
    author_id: stored.author_ids[0] ?? null,
    tags: stored.tags,
    organizations: (Array.isArray(doc.organizations) ? doc.organizations : []).map((o) => (o && typeof o === 'object' ? (o as { slug?: string }).slug : o)),
    event_date: doc.eventDate ? String(doc.eventDate).slice(0, 10) : null,
    geo_coverage: (doc.geoCoverage as string) ?? null,
    cover_media_id: stored.cover?.id ?? null,
    cover: stored.cover ? serializeMedia((await readMedia(ctx.payload, Number(stored.cover.id)))!) : null,
    sources: stored.sources,
    translations: Object.fromEntries(
      LANGS.map((l) => {
        const t = stored.translationsMd[l]
        return [l, { ...t, missing_fields: missingTranslationFields(t) }]
      }),
    ),
    publish_check: { ready: publishProblems(stored).length === 0, problems: publishProblems(stored) },
    readiness: readinessOut(doc.readiness as ReadinessJson | undefined, { dropWorkflow: !published }),
  }
}

/* ───────── slug to‘qnashuvi (409) ───────── */

async function slugConflicts(payload: Payload, sectionKey: string | undefined, slugs: Loc<string>, excludeId?: number): Promise<FieldError[]> {
  const out: FieldError[] = []
  for (const l of LANGS) {
    const slug = slugs[l]
    if (!slug) continue
    const r = await payload.find({
      collection: 'articles',
      locale: l,
      draft: true,
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { and: [{ slug: { equals: slug } }, ...(excludeId ? [{ id: { not_equals: excludeId } }] : [])] },
    })
    if (r.docs.length) {
      out.push({ field: `translations.${l}.slug`, locale: l, code: 'slug_taken', message: `Slug “${slug}” is already used by another ${l.toUpperCase()} article. Choose another slug.` })
      continue
    }
    // Eski manzil (301 yo‘naltirish manbasi) ham band: mavjud URL’lar o‘zgarmasin.
    const path = articlePath(l, sectionKey, slug)
    if (path) {
      const red = await payload.find({ collection: 'redirects', where: { from: { equals: path } }, limit: 1, depth: 0, overrideAccess: true })
      if (red.docs.length) out.push({ field: `translations.${l}.slug`, locale: l, code: 'slug_taken', message: `URL ${path} is reserved by an existing redirect. Choose another slug.` })
    }
  }
  return out
}

const slugConflictError = (errors: FieldError[]) => new EditorialError(409, 'slug_conflict', 'Slug already in use.', errors)

/** Payload / hook xatosi → API xatosi (ichki matnsiz, faqat tahririy sabab). */
function fromPayloadError(e: unknown): never {
  if (e instanceof EditorialError) throw e
  const err = e as { status?: number; message?: string; data?: { errors?: Array<{ path?: string; message?: string }> } }
  if (err?.data?.errors?.length) {
    throw validationError(err.data.errors.map((x) => ({ field: x.path ?? '(field)', code: 'invalid', message: x.message ?? 'Invalid value.' })))
  }
  if (e instanceof APIError && (err.status === 400 || err.status === 403)) throw new EditorialError(422, 'validation_failed', err.message ?? 'Rejected by CMS rules.')
  throw e
}

/* ───────── amallar ───────── */

async function writeArticle(ctx: Ctx, input: ArticleInput, refs: Refs, existing: { id: number; stored: Record<Lang, TranslationInput> } | null): Promise<number> {
  const { payload } = ctx
  const req: PayloadRequest = await createLocalReq({ user: actingUser(ctx.client, 'author') }, payload)
  await initTransaction(req)
  try {
    const shared = sharedData(input, refs)
    const changed = LANGS.filter((l) => input.translations?.[l])
    // Yaratishda birinchi til (odatda uz) bilan yoziladi, qolganlari — yangilash.
    const order: Lang[] = existing ? (changed.length ? changed : ['uz']) : [...changed.filter((l) => input.translations?.[l]?.title), ...changed.filter((l) => !input.translations?.[l]?.title)]
    let id = existing?.id
    let factIds: Array<string | undefined> | undefined
    for (const [i, l] of order.entries()) {
      const full = { ...(existing?.stored[l] ?? {}), ...(input.translations?.[l] ?? {}) }
      const data: Record<string, unknown> = { ...(i === 0 ? shared : {}), ...(await variantData(payload, input.translations?.[l], full)) }
      if (input.facts) data.facts = factsData(input, l, factIds)
      if (!id) {
        const doc = await payload.create({ collection: 'articles', locale: l, draft: true, data: { ...data, workflow: 'draft', _status: 'draft' } as never, overrideAccess: false, req, depth: 0 })
        id = doc.id as number
      } else {
        const doc = await payload.update({ collection: 'articles', id, locale: l, draft: true, data: data as never, overrideAccess: false, req, depth: 0 })
        if (input.facts && !factIds) factIds = ((doc as { facts?: Array<{ id?: string }> }).facts ?? []).map((f) => f.id)
      }
      if (input.facts && !factIds) {
        const d = (await payload.findByID({ collection: 'articles', id: id!, locale: l, draft: true, depth: 0, overrideAccess: true, req })) as { facts?: Array<{ id?: string }> }
        factIds = (d.facts ?? []).map((f) => f.id)
      }
    }
    // Faktlar barcha tillarda yozilsin (o‘zgarmagan tillar uchun ham claim).
    if (input.facts) {
      for (const l of LANGS.filter((x) => !order.includes(x))) {
        await payload.update({ collection: 'articles', id: id!, locale: l, draft: true, data: { facts: factsData(input, l, factIds) } as never, overrideAccess: false, req, depth: 0 })
      }
    }
    await commitTransaction(req)
    return id!
  } catch (e) {
    await killTransaction(req)
    fromPayloadError(e)
  }
}

export async function createArticle(ctx: Ctx, input: ArticleInput) {
  const refs = await resolveRefs(ctx.payload, input)
  const slugs = Object.fromEntries(LANGS.map((l) => [l, input.translations?.[l]?.slug])) as Loc<string>
  const conflicts = await slugConflicts(ctx.payload, refs.sectionKey, slugs)
  if (conflicts.length) throw slugConflictError(conflicts)
  const id = await writeArticle(ctx, input, refs, null)
  const doc = (await loadFull(ctx.payload, id))!
  return serializeArticle(ctx, doc)
}

export async function getArticle(ctx: Ctx, rawId: string, checkPagesFlag: boolean) {
  const doc = await loadOwn(ctx, rawId)
  return serializeArticle(ctx, doc, { checkPages: checkPagesFlag })
}

export async function patchArticle(ctx: Ctx, rawId: string, input: ArticleInput) {
  const doc = await loadOwn(ctx, rawId)
  const main = await loadMain(ctx.payload, doc.id)
  if (isPublishedEver(doc, main)) {
    throw new EditorialError(403, 'article_not_editable', 'Published articles cannot be changed through the API. Ask the editorial team to edit it in the CMS.', undefined, { article_id: doc.id })
  }
  const stored = await toStored(ctx.payload, doc)
  const refs = await resolveRefs(ctx.payload, input)
  const sectionKey = refs.sectionKey ?? stored.category ?? undefined
  // Bo‘lim o‘zgarsa ham, yangi slug berilsa ham — to‘qnashuv tekshiriladi.
  const slugs = Object.fromEntries(LANGS.map((l) => [l, input.translations?.[l]?.slug ?? (refs.sectionKey ? stored.translations[l].slug || undefined : undefined)])) as Loc<string>
  const conflicts = await slugConflicts(ctx.payload, sectionKey, slugs, doc.id)
  if (conflicts.length) throw slugConflictError(conflicts)
  await writeArticle(ctx, input, refs, { id: doc.id, stored: stored.translations })
  return serializeArticle(ctx, (await loadFull(ctx.payload, doc.id))!)
}

/**
 * Next.js on-demand ISR kaliti (.next/prerender-manifest.json → preview.previewModeId). Route handler ichidagi
 * revalidatePath javob tugagandan keyin qo‘llanadi, shuning uchun nashr javobidan oldin sahifa shu sarlavha bilan
 * darhol qayta yig‘iladi va keshga yoziladi (`x-nextjs-cache: REVALIDATED`). Fayl bo‘lmasa (dev) — oddiy so‘rov.
 */
let previewModeId: string | null | undefined
async function onDemandKey(): Promise<string | null> {
  if (previewModeId !== undefined) return previewModeId
  try {
    const { readFile } = await import('node:fs/promises')
    const { join } = await import('node:path')
    const m = JSON.parse(await readFile(join(process.cwd(), '.next', 'prerender-manifest.json'), 'utf8')) as { preview?: { previewModeId?: string } }
    previewModeId = m.preview?.previewModeId ?? null
  } catch {
    previewModeId = null
  }
  return previewModeId
}

/** Ochiq sahifalarni ichki manzil orqali tekshirish: 200 va to‘g‘ri til (sahifa tayyor bo‘lmaguncha “published” deyilmaydi). */
export async function checkPages(ctx: Ctx, urls: Record<Lang, string | null>, opts: { regenerate?: boolean } = {}) {
  const key = opts.regenerate ? await onDemandKey() : null
  const out = {} as Record<Lang, { url: string | null; ok: boolean; status: number | null }>
  for (const l of LANGS) {
    const url = urls[l]
    if (!url) {
      out[l] = { url: null, ok: false, status: null }
      continue
    }
    const path = new URL(url).pathname
    let status: number | null = null
    let ok = false
    // Birinchi urinish (nashrda) — sahifani darhol qayta yig‘ish; javob bermasa qisqa kutib qayta tekshiriladi.
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 1500))
      try {
        // Ketma-ket (parallel emas): 2 CPU’li serverni bosmaslik uchun.
        const headers: Record<string, string> = { accept: 'text/html', 'user-agent': 'puls-editorial-api-check' }
        if (key && attempt === 0) headers['x-prerender-revalidate'] = key
        const res = await fetch(`${ctx.cfg.selfOrigin}${path}`, { headers, redirect: 'manual', signal: AbortSignal.timeout(ctx.cfg.pageTimeoutMs), cache: 'no-store' })
        status = res.status
        const html = res.ok ? await res.text() : ''
        ok = res.status === 200 && html.includes(`<html lang="${l}"`)
      } catch {
        ok = false
      }
    }
    out[l] = { url, ok, status }
  }
  return out
}

export async function publishArticle(ctx: Ctx, rawId: string): Promise<{ status: number; body: unknown; articleId: number }> {
  const doc = await loadOwn(ctx, rawId)
  const main = await loadMain(ctx.payload, doc.id)
  if (isPublishedEver(doc, main)) {
    const out = await serializeArticle(ctx, doc)
    throw new EditorialError(409, 'already_published', 'This article is already published. Published articles cannot be changed through the API.', undefined, { article_id: doc.id, urls: out.urls, published_at: out.published_at })
  }
  const stored = await toStored(ctx.payload, doc)
  const problems = publishProblems(stored)
  if (problems.length) {
    throw new EditorialError(422, 'publish_requirements_not_met', 'The draft is not complete. Nothing was published.', problems, { article_id: doc.id })
  }
  try {
    // Bitta amal: tasdiq + nashr. CMS hook’lari uch til, tayyorlik va SEO/GEO gate’ni tekshiradi; bitta til o‘tmasa — hech biri chiqmaydi.
    await ctx.payload.update({ collection: 'articles', id: doc.id, locale: 'uz', data: { workflow: 'approved', _status: 'published' } as never, user: actingUser(ctx.client, 'editor'), overrideAccess: false, depth: 0 })
  } catch (e) {
    if (e instanceof APIError || (e as { status?: number }).status === 400) {
      const fresh = await loadFull(ctx.payload, doc.id)
      const r = readinessOut(fresh?.readiness as ReadinessJson | undefined, { dropWorkflow: true })
      const msg = (e as Error).message ?? ''
      const errors: FieldError[] = (r?.blocking ?? []).map((i) => ({ field: 'readiness', ...(i.locale ? { locale: i.locale as Lang } : {}), code: i.code, message: i.message }))
      throw new EditorialError(422, 'publish_gate_failed', 'CMS publishing checks failed (all three languages must pass). Nothing was published.', errors.length ? errors : [{ field: 'readiness', code: 'gate', message: msg.slice(0, 1000) }], { article_id: doc.id, readiness: r })
    }
    throw e
  }
  const after = await loadMain(ctx.payload, doc.id)
  const live = (after?.liveLocales as string[] | undefined) ?? []
  if (after?._status !== 'published' || !LANGS.every((l) => live.includes(l))) {
    // Kutilmagan holat: uch tildan kam chiqqan bo‘lsa — darhol qaytarish (nashrdan olish) va xato.
    await ctx.payload.update({ collection: 'articles', id: doc.id, locale: 'uz', data: { _status: 'draft', workflow: 'draft' } as never, user: actingUser(ctx.client, 'editor'), overrideAccess: false, depth: 0 }).catch(() => null)
    throw new EditorialError(422, 'publish_gate_failed', 'Not all three languages could be published; the article was returned to draft.', undefined, { article_id: doc.id })
  }
  const sectionKey = await sectionKeyOf(ctx.payload, after.section)
  const urls = publicUrls(sectionKey, after.slug, live)
  const body = {
    id: doc.id,
    published_at: after.publishedAt ?? null,
    urls,
    cms_edit_url: cmsEditUrl(doc.id),
  }
  if (!ctx.cfg.verifyPages) return { status: 200, articleId: doc.id, body: { ...body, status: 'published', pages_verified: false } }
  const pages = await checkPages(ctx, urls, { regenerate: true })
  if (LANGS.every((l) => pages[l].ok)) return { status: 200, articleId: doc.id, body: { ...body, status: 'published', pages_verified: true, pages } }
  // Bazada nashr qilingan, lekin sahifa hali javob bermadi: “published” demaymiz — holatni GET orqali tekshirish.
  return {
    status: 202,
    articleId: doc.id,
    body: { ...body, status: 'publishing', pages_verified: false, pages, status_url: `${SITE}/api/editorial/v1/articles/${doc.id}?check_pages=1`, retry_after_seconds: 30 },
  }
}
