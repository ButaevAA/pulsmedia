import { APIError, type Where, type CollectionAfterChangeHook, type CollectionBeforeChangeHook, type CollectionBeforeValidateHook, type FieldHook, type PayloadRequest } from 'payload'

import { writeAudit } from '../lib/audit'
import { isLocale, locales, type Locale } from '../lib/i18n'
import { isolatedReq } from '../lib/isolated-req'
import { lexicalToText, readingMinutes } from '../lib/lexical'
import { applyGate, gateState, type EditorReview } from '../lib/quality-gate'
import { checkReadiness, type ArticleVariant } from '../lib/readiness'
import { writeSeoGeoAudits, type SeoGeoAuditInput } from '../lib/seo-geo-audit'
import { hostOf, scoreArticle, type ScoreArticle, type ScoreFact, type ScoreSource, type ScoreVariant } from '../lib/seo-geo-score'
import { pathSegments } from '../lib/routes'
import { applyCachePlan, articleCachePlan } from '../lib/revalidation'
import { slugify } from '../lib/slugify'
import { approvalStamp, exceptionChangeError, isEditorRole, publishError, workflowTransitionError } from '../lib/workflow'

type Loc<T> = Partial<Record<Locale, T>> | T | undefined | null
type User = { id: number; role?: string } | null
// `intent` — “sources” bosqichidagi maydon (bo‘lmasligi mumkin: o‘qish himoyalangan).
const LOCALIZED = ['title', 'lead', 'keyPoints', 'body', 'translationStatus', 'slug', 'seoTitle', 'seoDescription', 'correctionNote', 'ogImage', 'intent', 'editorialReview'] as const

const currentLocale = (req: PayloadRequest): Locale => (isLocale(req.locale as string) ? (req.locale as Locale) : 'uz')
const pick = <T>(v: Loc<T>, l: Locale): T | undefined =>
  v && typeof v === 'object' && !Array.isArray(v) && l in (v as object) ? (v as Record<Locale, T>)[l] : undefined
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id?: unknown }).id : v) as number | string | null | undefined
const roleOf = (req: PayloadRequest) => (req.user as User)?.role

/** Nashrdan oldingi holat (asosiy jadval, barcha tillar): afterChange’da redirect va audit uchun. */
type Snapshot = { status?: string; slug: Partial<Record<Locale, string>>; section?: number | string | null; liveLocales: Locale[] }
const snapKey = (id: unknown) => `articleBefore:${String(id)}`

async function mainSnapshot(req: PayloadRequest, id: number | string): Promise<Snapshot | null> {
  // db.findOne req.locale’ni o‘zgartirmaydi; tranzaksiya ichida o‘qiydi.
  const row = (await req.payload.db.findOne({ collection: 'articles', where: { id: { equals: id } }, locale: 'all', req })) as Record<string, unknown> | null
  if (!row) return null
  const slug = (row.slug && typeof row.slug === 'object' ? row.slug : {}) as Partial<Record<Locale, string>>
  return { status: row._status as string | undefined, slug, section: idOf(row.section), liveLocales: ((row.liveLocales as Locale[] | null) ?? []).filter(isLocale) }
}

export const articleBeforeValidate: CollectionBeforeValidateHook = ({ data }) => {
  if (data && !data.slug && typeof data.title === 'string' && data.title.trim()) data.slug = slugify(data.title)
  else if (data && typeof data.slug === 'string') data.slug = slugify(data.slug)
  return data
}

/** “Istisno” maydoni: muallif o‘zgartirsa — aniq xato (aks holda field access jim olib tashlaydi). */
export const publishExceptionGuard: FieldHook = ({ value, originalDoc, req }) => {
  const err = exceptionChangeError(roleOf(req), value, originalDoc?.publishException)
  if (err) throw new APIError(err, 403)
  return value
}

const REVIEW_KEYS = ['seoScore', 'geoScore', 'notes', 'majorIssue'] as const
const reviewValue = (r: unknown, k: (typeof REVIEW_KEYS)[number]) => {
  const v = (r as Record<string, unknown> | null | undefined)?.[k]
  return v === '' || v === undefined || v === false ? null : v
}
export const reviewChanged = (next: unknown, prev: unknown) => REVIEW_KEYS.some((k) => reviewValue(next, k) !== reviewValue(prev, k))

/**
 * “Tahrirchi bahosi”: muallif o‘zgartirsa — aniq xato (field access jim olib tashlaydi).
 * Solishtirish oxirgi versiya (draft ham) bilan: originalDoc asosiy jadvaldan eskirgan bo‘lishi mumkin.
 */
export const editorialReviewGuard: FieldHook = async ({ value, originalDoc, req }) => {
  const role = roleOf(req)
  if (!role || isEditorRole(role) || value == null) return value
  let prev = originalDoc?.editorialReview
  if (originalDoc?.id) {
    const latest = await req.payload.findByID({ collection: 'articles', id: originalDoc.id, locale: currentLocale(req), draft: true, depth: 0, req: isolatedReq(req) }).catch(() => null)
    if (latest) prev = (latest as { editorialReview?: unknown }).editorialReview
  }
  if (reviewChanged(value, prev)) throw new APIError('Tahrirchi bahosini (SEO/GEO) faqat muharrir yoki admin qo‘ya oladi.', 403)
  return value
}

/** Bog‘langan hujjatlar (id bo‘lsa — bazadan; kolleksiya bo‘lmasa — o‘zgarishsiz). */
async function resolveRefs(req: PayloadRequest, collection: string, values: unknown[]): Promise<Map<string, Record<string, unknown>>> {
  const out = new Map<string, Record<string, unknown>>()
  const ids: Array<number | string> = []
  for (const v of values) {
    if (v && typeof v === 'object') out.set(String((v as { id?: unknown }).id), v as Record<string, unknown>)
    else if (v != null) ids.push(v as number | string)
  }
  const missing = ids.filter((id) => !out.has(String(id)))
  if (missing.length && (req.payload.collections as Record<string, unknown>)[collection]) {
    const found = await req.payload
      .find({ collection: collection as 'organizations', where: { id: { in: missing } }, locale: 'all', depth: 0, limit: missing.length, pagination: false, req: isolatedReq(req) })
      .catch(() => null)
    for (const d of found?.docs ?? []) out.set(String(d.id), d as unknown as Record<string, unknown>)
  }
  return out
}
const nameIn = (doc: Record<string, unknown> | undefined, l: Locale): string[] => {
  const n = doc?.name
  const v = typeof n === 'string' ? n : n && typeof n === 'object' ? (n as Record<string, string>)[l] : undefined
  const aliases = Array.isArray(doc?.aliases) ? (doc!.aliases as Array<{ value?: string; alias?: string; name?: string }>).map((a) => a?.value ?? a?.alias ?? a?.name ?? '') : []
  return [v ?? '', ...aliases].filter(Boolean)
}

/** Materialning maqola URL’i: /{til}/{bo‘lim}/{slug}/ */
export function articlePath(locale: Locale, sectionKey: string | undefined, slug: string | undefined): string | null {
  if (!sectionKey || !slug) return null
  const seg = (pathSegments as Record<string, Record<Locale, string>>)[sectionKey]?.[locale]
  return seg ? `/${locale}/${seg}/${slug}/` : null
}

async function sectionKey(req: PayloadRequest, section: unknown): Promise<string | undefined> {
  if (section && typeof section === 'object' && 'key' in section) return (section as { key: string }).key
  const id = idOf(section)
  if (!id) return undefined
  const s = await req.payload.findByID({ collection: 'sections', id: id as number, depth: 0, req: isolatedReq(req) }).catch(() => null)
  return (s as { key?: string } | null)?.key
}

/** Media alt matni (barcha tillar). Hujjat obyekt bo‘lsa — o‘zidan, id bo‘lsa — bazadan. */
async function mediaAlt(req: PayloadRequest, media: unknown): Promise<Loc<string>> {
  if (!media) return null
  if (typeof media === 'object') return (media as { alt?: Loc<string> }).alt ?? null
  const doc = await req.payload.findByID({ collection: 'media', id: media as number, locale: 'all', depth: 0, req: isolatedReq(req) }).catch(() => null)
  return ((doc as { alt?: Loc<string> } | null)?.alt ?? null) as Loc<string>
}
const altIn = (alt: Loc<string>, l: Locale) => (typeof alt === 'string' ? alt : pick(alt, l)) ?? null

const gateKey = (id: unknown) => `seoGeoGate:${String(id ?? 'new')}`
const SITE_HOST = hostOf(process.env.NEXT_PUBLIC_SITE_URL)

/** Baholash uchun kirish: barcha tillardagi joriy holatdan (manba va entity hujjatlari himoyalangan holda o‘qiladi). */
async function buildScoreInput(
  req: PayloadRequest,
  merged: Record<string, unknown>,
  variants: Partial<Record<Locale, ArticleVariant>>,
  extra: Pick<ScoreArticle, 'slugConflicts' | 'duplicateTitles' | 'duplicateDescriptions'>,
): Promise<ScoreArticle> {
  const arr = <T>(v: unknown) => (Array.isArray(v) ? (v as T[]) : [])
  const rawSources = arr<Record<string, unknown>>(merged.sources)
  const refs = await resolveRefs(req, 'sources', rawSources.map((s) => s.ref).filter((r) => r != null))
  const sources: ScoreSource[] = rawSources.map((s) => ({
    name: s.name as string,
    url: s.url as string,
    kind: (s.kind as string) ?? null,
    publishedAt: (s.publishedAt as string) ?? null,
    checkedAt: (s.checkedAt as string) ?? null,
    ref: s.ref != null ? ((refs.get(String(idOf(s.ref))) as ScoreSource['ref']) ?? (idOf(s.ref) as number)) : null,
  }))
  const orgValues = [...arr(merged.organizations), ...arr(merged.targetEntities), ...arr(merged.relatedEntities)]
  const orgs = await resolveRefs(req, 'organizations', orgValues)
  const entityNames: Partial<Record<Locale, string[]>> = {}
  for (const l of locales) entityNames[l] = orgValues.flatMap((o) => nameIn(orgs.get(String(idOf(o))), l))
  const out: Partial<Record<Locale, ScoreVariant>> = {}
  for (const l of locales) {
    const v = variants[l]
    if (!v) continue
    out[l] = {
      ...v,
      keyPoints: v.keyPoints ?? [],
      body: pick(merged.body as Loc<unknown>, l),
      intent: pick(merged.intent as Loc<string>, l) ?? null,
      correctionNote: pick(merged.correctionNote as Loc<string>, l) ?? null,
    }
  }
  return {
    format: merged.format as string,
    section: merged.section,
    authorsCount: arr(merged.authors).length,
    hasCover: !!merged.cover,
    robots: merged.robots as ScoreArticle['robots'],
    exception: merged.publishException as ScoreArticle['exception'],
    sources,
    facts: arr<ScoreFact>(merged.facts),
    topicsCount: arr(merged.topics).length,
    organizationsCount: arr(merged.organizations).length,
    targetEntitiesCount: arr(merged.targetEntities).length,
    relatedCount: arr(merged.related).length,
    entityNames,
    publishedAt: (merged.publishedAt as string) ?? null,
    firstPublishedAt: (merged.firstPublishedAt as string) ?? null,
    contentUpdatedAt: (merged.contentUpdatedAt as string) ?? null,
    variants: out,
    siteHosts: SITE_HOST ? [SITE_HOST] : [],
    ...extra,
  }
}

export const articleBeforeChange: CollectionBeforeChangeHook = async ({ data, req, originalDoc, operation }) => {
  const locale = currentLocale(req)
  const user = req.user as User
  const role = user?.role
  const fixture = !!req.context?.fixture
  if (operation === 'create' && user) data.createdBy = user.id

  // Barcha tillardagi joriy holat + shu so‘rovdagi o‘zgarishlar.
  // Ichki chaqiruvlar req nusxasi bilan: aks holda locale: 'all' asosiy so‘rovning tilini almashtiradi.
  const full = originalDoc?.id
    ? ((await req.payload.findByID({ collection: 'articles', id: originalDoc.id, locale: 'all', draft: true, depth: 1, req: isolatedReq(req) }).catch(() => null)) as Record<string, unknown> | null)
    : null
  const merged: Record<string, unknown> = { ...(full ?? {}), ...data }
  for (const key of LOCALIZED) {
    const base = (full?.[key] && typeof full[key] === 'object' && !Array.isArray(full[key]) ? (full[key] as object) : {}) as Record<string, unknown>
    merged[key] = key in data ? { ...base, [locale]: data[key] } : base
  }
  // Faktlar jadvali umumiy, `claim` esa til bo‘yicha: shu so‘rovdagi matnni oldingi tillar bilan birlashtirish.
  if (Array.isArray(data.facts)) {
    const prev = new Map(((full?.facts as Array<Record<string, unknown>> | undefined) ?? []).map((f) => [String(f.id), f]))
    merged.facts = (data.facts as Array<Record<string, unknown>>).map((f) => {
      const p = prev.get(String(f.id))?.claim
      const base = p && typeof p === 'object' ? (p as Record<string, unknown>) : {}
      return { ...f, claim: f.claim && typeof f.claim === 'object' ? f.claim : { ...base, [locale]: f.claim } }
    })
  }

  // Tahririy holat (PLAN.md 6): kim qaysi holatga o‘tkaza oladi.
  // Oxirgi versiya (draft ham) — `full`; originalDoc asosiy jadvaldan eskirgan bo‘lishi mumkin.
  const prevWorkflow = (full?.workflow as string | undefined) ?? (originalDoc?.workflow as string | undefined) ?? 'draft'
  // Muallif — faqat o‘zi yaratgan, hali Draft holatidagi material. Access so‘rovi asosiy jadvalni tekshiradi,
  // draft saqlashlar esa faqat versiyalarga yoziladi: shuning uchun oxirgi versiya bo‘yicha shu yerda ham tekshiriladi.
  if (operation === 'update' && role && !isEditorRole(role)) {
    if (idOf(full?.createdBy ?? originalDoc?.createdBy) !== user?.id) throw new APIError('Muallif faqat o‘zi yaratgan materialni tahrirlaydi.', 403)
    if (prevWorkflow !== 'draft') throw new APIError('Material muharrirga yuborilgan: endi uni faqat muharrir tahrirlaydi yoki draftga qaytaradi.', 403)
  }
  if (fixture && data._status === 'published') data.workflow = 'approved'
  const nextWorkflow = (data.workflow as string | undefined) ?? prevWorkflow
  const wfError = workflowTransitionError(role, prevWorkflow, nextWorkflow)
  if (wfError) throw new APIError(wfError, 403)
  const stamp = approvalStamp(prevWorkflow, nextWorkflow, user?.id)
  if (stamp) Object.assign(data, stamp)

  // Tahrirchi bahosi (joriy til): kim va qachon baholagani faqat server tomonidan yoziladi.
  const prevReview = pick(full?.editorialReview as Loc<EditorReview>, locale) ?? null
  if (data.editorialReview && typeof data.editorialReview === 'object') {
    const changed = isEditorRole(role) && reviewChanged(data.editorialReview, prevReview)
    data.editorialReview = {
      ...data.editorialReview,
      reviewedBy: changed ? user!.id : idOf(prevReview?.reviewedBy) ?? null,
      reviewedAt: changed ? new Date().toISOString() : prevReview?.reviewedAt ?? null,
    }
    ;(merged.editorialReview as Record<string, unknown>)[locale] = data.editorialReview
  }

  const coverAlt = await mediaAlt(req, merged.cover)
  const ogAlts: Partial<Record<Locale, Loc<string>>> = {}
  for (const l of locales) {
    const og = pick(merged.ogImage as Loc<unknown>, l)
    if (og) ogAlts[l] = await mediaAlt(req, og)
  }
  const variants: Partial<Record<Locale, ArticleVariant>> = {}
  for (const l of locales) {
    const kp = pick(merged.keyPoints as Loc<Array<{ text?: string }>>, l)
    variants[l] = {
      title: pick(merged.title as Loc<string>, l),
      slug: pick(merged.slug as Loc<string>, l),
      lead: pick(merged.lead as Loc<string>, l),
      bodyText: lexicalToText(pick(merged.body as Loc<unknown>, l)),
      keyPoints: kp?.map((k) => k.text ?? ''),
      seoTitle: pick(merged.seoTitle as Loc<string>, l),
      seoDescription: pick(merged.seoDescription as Loc<string>, l),
      coverAlt: merged.cover ? altIn(coverAlt, l) : null,
      hasOgImage: l in ogAlts,
      ogImageAlt: l in ogAlts ? altIn(ogAlts[l] ?? null, l) : null,
      translationStatus: pick(merged.translationStatus as Loc<string>, l),
    }
  }

  // Slug to‘qnashuvi va takror sarlavha / description (har til uchun, boshqa materiallarda).
  const slugConflicts: Partial<Record<Locale, boolean>> = {}
  const duplicateTitles: Partial<Record<Locale, boolean>> = {}
  const duplicateDescriptions: Partial<Record<Locale, boolean>> = {}
  const notSelf = originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : []
  for (const l of locales) {
    const v = variants[l]
    if (v?.slug) {
      const found = await req.payload.find({
        collection: 'articles', locale: l, draft: true, depth: 0, limit: 1, pagination: false,
        where: { and: [{ slug: { equals: v.slug } }, ...notSelf] },
        req: isolatedReq(req),
      })
      slugConflicts[l] = found.docs.length > 0
    }
    if (v?.translationStatus !== 'ready') continue
    const or: Where[] = [...(v.title?.trim() ? [{ title: { equals: v.title.trim() } }] : []), ...(v.seoDescription?.trim() ? [{ seoDescription: { equals: v.seoDescription.trim() } }] : [])]
    if (!or.length) continue
    const dup = await req.payload.find({
      collection: 'articles', locale: l, depth: 0, limit: 5, pagination: false,
      select: { title: true, seoDescription: true },
      where: { and: [{ or }, ...notSelf] },
      req: isolatedReq(req),
    })
    duplicateTitles[l] = dup.docs.some((d) => (d.title ?? '').trim() === v.title?.trim())
    duplicateDescriptions[l] = !!v.seoDescription?.trim() && dup.docs.some((d) => (d.seoDescription ?? '').trim() === v.seoDescription?.trim())
  }

  const readiness = checkReadiness({
    format: merged.format as string,
    section: merged.section,
    authorsCount: Array.isArray(merged.authors) ? merged.authors.length : 0,
    hasCover: !!merged.cover,
    sourcesCount: Array.isArray(merged.sources) ? merged.sources.length : 0,
    robots: merged.robots as { noindex?: boolean },
    exception: merged.publishException as { enabled?: boolean; reason?: string },
    variants,
    slugConflicts,
    duplicateTitles,
    duplicateDescriptions,
    // Test bazasi (V26 namunalari) tasdiq bosqichisiz yuklanadi.
    approved: fixture ? undefined : nextWorkflow === 'approved',
  })

  // SEO/GEO Quality Gate (PLAN.md 12.2 qaror 1; src/lib/quality-gate.ts): har til bo‘yicha avtomatik ball
  // har saqlashda hisoblanadi; nashr qilinadigan tillar uchun ≥ 9 yoki tahrirchi bahosi + izoh; critical blocker’lar
  // ballga qaramay to‘xtatadi. Test bazasi (fixture) uchun ball saqlanadi, lekin nashrni to‘xtatmaydi.
  const scoreInput = await buildScoreInput(req, merged, variants, { slugConflicts, duplicateTitles, duplicateDescriptions })
  const scores = scoreArticle(scoreInput)
  const reviews = Object.fromEntries(locales.map((l) => [l, pick(merged.editorialReview as Loc<EditorReview>, l) ?? null])) as Partial<Record<Locale, EditorReview | null>>
  const gated = applyGate(readiness, scores, reviews, scoreInput)
  const checked = fixture ? readiness : gated.readiness
  // Test bazasi (V26 namunalari): to‘suvchi muammo bo‘lsa ham tayyor tillar ko‘rsatiladi.
  data.readiness = {
    ...checked,
    ...(fixture ? { publishLocales: readiness.readyLocales } : {}),
    scores,
    gate: gateState(gated.decisions),
    checkedAt: new Date().toISOString(),
  }
  data.liveLocales = fixture ? readiness.readyLocales : checked.publishLocales
  const text = variants[locale]?.bodyText
  if (text) data.readingTime = readingMinutes(text)

  // Avval nashr qilingan materialning asosiy jadvaldagi holati (slug 301, nashrdan olish auditi).
  if (operation === 'update' && originalDoc?.id && (data._status === 'published' || full?.firstPublishedAt)) {
    const snap = await mainSnapshot(req, originalDoc.id)
    if (snap) req.context[snapKey(originalDoc.id)] = snap
  }

  if (data._status === 'published') {
    // Qo‘lda ham, rejalashtirilgan nashrda ham (schedulePublish vazifasi shu hook’dan o‘tadi).
    // Faqat lokal API (seed skriptlari) context.fixture qo‘ya oladi; REST/GraphQL orqali mumkin emas.
    if (!fixture) {
      const roleError = role ? publishError(role, 'approved') : null
      if (roleError) throw new APIError(roleError, 403)
      const audit: SeoGeoAuditInput = {
        article: originalDoc?.id ?? null,
        title: pick(merged.title as Loc<string>, locale) ?? pick(merged.title as Loc<string>, 'uz') ?? String(originalDoc?.id ?? ''),
        decisions: gated.decisions,
        scores,
        reviews,
        user: user?.id ?? null,
        scheduled: !!req.context?.scheduledPublish,
        fallbackReasons: checked.blocking.map((i) => (i.locale ? `[${i.locale.toUpperCase()}] ` : '') + i.message),
      }
      if (checked.blocking.length) {
        // Bloklangan urinish: nashr tranzaksiyasi bekor bo‘ladi, jurnal yozuvi esa mustaqil saqlanadi.
        await writeSeoGeoAudits({ payload: req.payload }, audit).catch((e) => req.payload.logger.error({ err: e, msg: 'seo-geo-audits: yozilmadi' }))
        const list = checked.blocking.map((i) => (i.locale ? `[${i.locale.toUpperCase()}] ` : '') + i.message).join(' ')
        throw new APIError(`Nashrga tayyor emas: ${list}`, 400)
      }
      req.context[gateKey(originalDoc?.id)] = audit
    }
    const now = new Date().toISOString()
    if (!full?.firstPublishedAt && !data.firstPublishedAt) data.firstPublishedAt = now
    if (!data.publishedAt && !full?.publishedAt) data.publishedAt = now
  }
  return data
}

async function upsertRedirect(req: PayloadRequest, from: string, to: string) {
  const r = isolatedReq(req)
  await req.payload.delete({ collection: 'redirects', where: { from: { equals: to } }, req: r }).catch(() => null)
  const existing = await req.payload.find({ collection: 'redirects', where: { from: { equals: from } }, limit: 1, req: r })
  if (existing.totalDocs) await req.payload.update({ collection: 'redirects', id: existing.docs[0].id, data: { to }, req: r })
  else await req.payload.create({ collection: 'redirects', data: { from, to, reason: 'slug' }, req: r })
  // Eski manzilga yo‘naltirilgan zanjirlarni yangi manzilga qisqartirish.
  const chained = await req.payload.find({ collection: 'redirects', where: { to: { equals: from } }, limit: 100, req: r })
  for (const x of chained.docs) await req.payload.update({ collection: 'redirects', id: x.id, data: { to }, req: r })
}

/**
 * Nashrdan keyin: slug yoki bo‘lim o‘zgargan har til uchun 301 (PLAN.md 7.1) va audit; nashrdan olish auditi; kesh.
 * Oldingi holat — oxirgi nashr qilingan (asosiy jadval), autosave draft emas: draftda o‘zgartirilgan slug ham 301 oladi.
 */
export const articleAfterChange: CollectionAfterChangeHook = async ({ doc, req }) => {
  const key = snapKey(doc.id)
  const before = req.context[key] as Snapshot | undefined
  delete req.context[key]
  if (!before) {
    // Yangi hujjat darhol nashr qilindi (create + published).
    if (doc._status !== 'published') return doc
    const after = await mainSnapshot(req, doc.id)
    if (!after) return doc
    const k = await sectionKey(req, after.section)
    await revalidate(req, doc, after.liveLocales.map((l) => ({ locale: l, path: articlePath(l, k, after.slug[l]) })))
    return doc
  }
  const after = await mainSnapshot(req, doc.id)
  if (!after) return doc
  // Draft/autosave saqlash (nashr qilingan maqolada ham): saytdagi holat (asosiy jadval) o‘zgarmadi — kesh tegilmaydi.
  if (doc._status !== 'published' && after.status === before.status) return doc
  const fixture = !!req.context?.fixture
  const userId = (req.user as User)?.id ?? null
  const paths: Array<{ locale: Locale; path: string | null }> = []

  if (before.status === 'published' && after.status === 'published') {
    const prevKey = await sectionKey(req, before.section)
    const nowKey = before.section === after.section ? prevKey : await sectionKey(req, after.section)
    for (const l of locales) {
      const was = before.liveLocales.includes(l)
      const is = after.liveLocales.includes(l)
      const from = articlePath(l, prevKey, before.slug[l])
      const to = articlePath(l, nowKey, after.slug[l])
      // Til qo‘shildi yoki olib tashlandi: o‘sha tildagi sahifa va ro‘yxatlar ham yangilansin.
      if (!was || !is) {
        if (is) paths.push({ locale: l, path: to })
        if (was) paths.push({ locale: l, path: from })
        continue
      }
      paths.push({ locale: l, path: to })
      if (!from || !to || from === to) continue
      await upsertRedirect(req, from, to)
      paths.push({ locale: l, path: from })
      if (!fixture) {
        await writeAudit({ req }, {
          action: 'slug_change', summary: `Manzil o‘zgardi (${l.toUpperCase()}): ${from} → ${to}`,
          user: userId, article: doc.id, fromUrl: from, toUrl: to, details: { locale: l },
        })
      }
    }
  } else if (before.status === 'published' && after.status !== 'published') {
    // Nashrdan olindi (asosiy jadval draft’ga o‘tdi; oddiy draft saqlash asosiy jadvalni o‘zgartirmaydi).
    const k = await sectionKey(req, before.section)
    for (const l of before.liveLocales) paths.push({ locale: l, path: articlePath(l, k, before.slug[l]) })
    if (!fixture) {
      await writeAudit({ req }, {
        action: 'unpublish', summary: `Nashrdan olindi: ${before.slug.uz ?? before.slug.ru ?? before.slug.en ?? doc.id}`,
        user: userId, article: doc.id, localesPublished: before.liveLocales,
      })
    }
  } else if (after.status === 'published') {
    const k = await sectionKey(req, after.section)
    for (const l of after.liveLocales) paths.push({ locale: l, path: articlePath(l, k, after.slug[l]) })
  }
  await revalidate(req, doc, paths)
  return doc
}

/**
 * Faqat shu maqola ko‘rinadigan sahifalar keshini yangilaydi (lib/revalidation.ts): maqola, bosh sahifa,
 * ro‘yxatlar, mavzu va muallif sahifalari. Butun til bo‘limi (layout) endi yangilanmaydi.
 */
async function revalidate(req: PayloadRequest, doc: Record<string, unknown>, paths: Array<{ locale: Locale; path: string | null }>) {
  if (!paths.length) return
  const affected = [...new Set(paths.map((p) => p.locale))]
  let topicSlugs: Partial<Record<Locale, string[]>> = {}
  let authorSlugs: string[] = []
  try {
    const topicIds = ((doc.topics as unknown[] | null) ?? []).map(idOf).filter((v) => v != null)
    const authorIds = ((doc.authors as unknown[] | null) ?? []).map(idOf).filter((v) => v != null)
    if (topicIds.length) {
      const topics = await req.payload.find({ collection: 'topics', where: { id: { in: topicIds } }, locale: 'all', depth: 0, limit: topicIds.length, pagination: false, req: isolatedReq(req) })
      topicSlugs = Object.fromEntries(
        affected.map((l) => [l, topics.docs.map((t) => ((t.slug as unknown as Partial<Record<Locale, string>>) ?? {})[l]).filter((x): x is string => !!x)]),
      )
    }
    if (authorIds.length) {
      const authors = await req.payload.find({ collection: 'authors', where: { id: { in: authorIds } }, depth: 0, limit: authorIds.length, pagination: false, req: isolatedReq(req) })
      authorSlugs = authors.docs.map((a) => a.slug).filter((x): x is string => !!x)
    }
  } catch {
    // Mavzu/muallif topilmasa ham maqola, bosh sahifa va ro‘yxatlar yangilanadi.
  }
  await applyCachePlan(articleCachePlan({ locales: affected, articlePaths: paths.map((p) => p.path), topicSlugs, authorSlugs }))
}

/** Audit: tasdiq, nashr va istisno bilan nashr (kim, qachon, qaysi tillar, sabab). */
export const articleAuditAfterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, req, data, operation }) => {
  if (req.context?.fixture) return doc
  const userId = (req.user as User)?.id ?? null
  const title = typeof doc.title === 'string' ? doc.title : String(doc.id)
  const scheduled = !!req.context?.scheduledPublish
  if (doc.workflow === 'approved' && (operation === 'create' || previousDoc?.workflow !== 'approved')) {
    await writeAudit({ req }, { action: 'approve', summary: `Tasdiqlandi: ${title}`, user: userId, article: doc.id })
  }
  if (data?._status === 'published' && doc._status === 'published') {
    // SEO/GEO Quality Gate jurnali: o‘tgan nashr urinishi (nashr bilan bitta tranzaksiyada).
    const gate = (req.context[gateKey(operation === 'create' ? undefined : doc.id)] ?? req.context[gateKey(undefined)]) as SeoGeoAuditInput | undefined
    if (gate) {
      delete req.context[gateKey(operation === 'create' ? undefined : doc.id)]
      delete req.context[gateKey(undefined)]
      await writeSeoGeoAudits({ req }, { ...gate, article: doc.id })
    }
    const live = ((doc.liveLocales ?? []) as Locale[]).filter(isLocale)
    const missing = locales.filter((l) => !live.includes(l))
    const ex = doc.publishException as { enabled?: boolean; reason?: string } | undefined
    const exception = !!ex?.enabled && missing.length > 0
    await writeAudit({ req }, {
      action: exception ? 'publish_exception' : 'publish',
      summary: `${exception ? 'Istisno bilan nashr' : 'Nashr qilindi'}${scheduled ? ' (rejalashtirilgan)' : ''}: ${title}`,
      user: userId,
      article: doc.id,
      reason: exception ? ex?.reason ?? null : null,
      localesPublished: live,
      localesMissing: missing,
      details: scheduled ? { scheduled: true, jobId: req.context?.jobId ?? null } : undefined,
    })
  }
  return doc
}
