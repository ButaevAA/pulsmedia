import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  CollectionBeforeDeleteHook,
  PayloadRequest,
} from 'payload'

import { resolveSiteUrl } from '../lib/feeds'
import { locales, type Locale } from '../lib/i18n'
import { indexNowActive, indexNowKey, indexNowUrls, pingIndexNow, type LiveState } from '../lib/indexnow'
import { articleHref, SECTION_KEYS } from '../lib/routes'

/**
 * Materiallar uchun IndexNow (PLAN.md 7.8). Saqlashdan oldin nashr qilingan holat (asosiy yozuv, barcha tillar)
 * eslab qolinadi, keyin yangisi bilan solishtiriladi: nashr, mazmunli yangilanish (contentUpdatedAt),
 * slug/bo‘lim o‘zgarishi (eski + yangi URL), olib tashlash yoki o‘chirish. Draft/autosave saqlash
 * asosiy yozuvni o‘zgartirmaydi, shuning uchun xabar yuborilmaydi.
 * Hech qachon xato tashlamaydi va saqlashni kutdirmaydi (so‘rov fon rejimida).
 */

const ctxKey = (id: unknown) => `indexnow:before:${String(id)}`
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id?: unknown }).id : v)

/**
 * Payload’ning ichki so‘rovlari (req bilan) req.locale ni o‘zgartiradi (locale: 'all'); asosiy saqlash
 * shu req bilan davom etgani uchun til va fallback qiymati albatta tiklanadi.
 */
async function keepingLocale<T>(req: PayloadRequest, fn: () => Promise<T>): Promise<T> {
  const { locale, fallbackLocale } = req
  try {
    return await fn()
  } finally {
    req.locale = locale
    req.fallbackLocale = fallbackLocale
  }
}

const liveState = (req: PayloadRequest, id: unknown) => keepingLocale(req, () => readLiveState(req, id))

async function readLiveState(req: PayloadRequest, id: unknown): Promise<LiveState> {
  const doc = (await req.payload
    .findByID({ collection: 'articles', id: id as number, locale: 'all', depth: 0, draft: false, overrideAccess: true, disableErrors: true, req })
    .catch(() => null)) as Record<string, unknown> | null
  if (!doc || doc._status !== 'published') return { urls: [] }
  if ((doc.robots as { noindex?: boolean } | undefined)?.noindex) return { urls: [] }
  const sectionId = idOf(doc.section)
  const section = sectionId
    ? ((await req.payload.findByID({ collection: 'sections', id: sectionId as number, depth: 0, disableErrors: true, req }).catch(() => null)) as { key?: string } | null)
    : null
  const key = section?.key
  if (!key || !(SECTION_KEYS as readonly string[]).includes(key)) return { urls: [] }
  const slugs = (doc.slug && typeof doc.slug === 'object' ? doc.slug : {}) as Partial<Record<Locale, string>>
  const live = (doc.liveLocales ?? []) as Locale[]
  const urls = locales.filter((l) => live.includes(l) && slugs[l]).map((l) => articleHref(l, key, slugs[l]))
  return { urls, contentUpdatedAt: (doc.contentUpdatedAt as string | null) ?? null }
}

async function send(req: PayloadRequest, paths: string[]) {
  const key = indexNowKey()
  if (!key || !paths.length) return
  const settings = (await keepingLocale(req, () => req.payload.findGlobal({ slug: 'site-settings', depth: 0, req })).catch(() => null)) as { indexingEnabled?: boolean; primaryDomain?: string } | null
  if (!settings?.indexingEnabled) return
  const site = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL, settings.primaryDomain)
  pingIndexNow(
    site,
    paths.map((p) => site + p),
    { key, logger: { info: (m) => req.payload.logger.info(m), error: (m) => req.payload.logger.error(m) } },
  )
}

export const indexNowBeforeChange: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
  if (!indexNowActive() || operation !== 'update' || !originalDoc?.id) return data
  try {
    // Avval hisoblanadi, keyin yoziladi: Payload ichki so‘rovlari req.context obyektini almashtiradi.
    const state = await liveState(req, originalDoc.id)
    req.context[ctxKey(originalDoc.id)] = state
  } catch (err) {
    req.payload.logger.error(`[indexnow] ${err instanceof Error ? err.message : String(err)}`)
  }
  return data
}

export const indexNowAfterChange: CollectionAfterChangeHook = async ({ doc, req }) => {
  if (!indexNowActive()) return doc
  try {
    const before = req.context[ctxKey(doc.id)] as LiveState | undefined
    delete req.context[ctxKey(doc.id)]
    const after = await liveState(req, doc.id)
    await send(req, indexNowUrls(before ?? { urls: [] }, after))
  } catch (err) {
    req.payload.logger.error(`[indexnow] ${err instanceof Error ? err.message : String(err)}`)
  }
  return doc
}

export const indexNowBeforeDelete: CollectionBeforeDeleteHook = async ({ id, req }) => {
  if (!indexNowActive()) return
  try {
    const state = await liveState(req, id)
    req.context[ctxKey(id)] = state
  } catch (err) {
    req.payload.logger.error(`[indexnow] ${err instanceof Error ? err.message : String(err)}`)
  }
}

export const indexNowAfterDelete: CollectionAfterDeleteHook = async ({ id, doc, req }) => {
  if (!indexNowActive()) return doc
  try {
    const before = req.context[ctxKey(id)] as LiveState | undefined
    delete req.context[ctxKey(id)]
    await send(req, indexNowUrls(before, { urls: [] }))
  } catch (err) {
    req.payload.logger.error(`[indexnow] ${err instanceof Error ? err.message : String(err)}`)
  }
  return doc
}
