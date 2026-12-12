import { APIError, type CollectionBeforeChangeHook, type Endpoint, type FieldHook, type PayloadRequest } from 'payload'

import { findEntityMentions, resolveEntity, type ResolvableEntity } from '../lib/entity-resolve'
import { isolatedReq } from '../lib/isolated-req'
import { lexicalToText } from '../lib/lexical'

/**
 * Bilimlar bazasi hook’lari (PLAN.md 12.3 PR 9).
 * - Egalik: tizimga kirmaganlar (public sahifa, REST) faqat tasdiqlangan qatorlarni oladi.
 * - Bog‘lash taklifi: material saqlanganda matnda nomi uchragan, lekin bog‘lanmagan tashkilotlar — faqat admin maydonida, avtomatik bog‘lanmaydi.
 * - Resolver endpoint: GET /api/organizations/resolve?q=… (muharrir va admin uchun).
 */

type Row = { verified?: boolean | null }
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id?: unknown }).id : v) as number | string | null | undefined
const roleOf = (req: PayloadRequest) => (req.user as { role?: string } | null)?.role ?? ''

/** Egalik qatorlari: tizimga kirgan foydalanuvchi hammasini, boshqalar faqat `verified` qatorlarni ko‘radi. */
export const publicOwnershipAfterRead: FieldHook = ({ value, req }) => {
  if (req.user || !Array.isArray(value)) return value
  return (value as Row[]).filter((r) => r?.verified === true)
}

/** Resolver uchun tashkilotlar (barcha tillar, faqat nom maydonlari). */
async function resolvableOrganizations(req: PayloadRequest): Promise<(ResolvableEntity & { type?: string })[]> {
  const res = await req.payload.find({
    collection: 'organizations',
    locale: 'all',
    depth: 0,
    pagination: false,
    select: { name: true, slug: true, type: true, legalName: true, brandName: true, aliases: true },
    req: isolatedReq(req),
  })
  return res.docs as unknown as (ResolvableEntity & { type?: string })[]
}

/** GET /api/organizations/resolve?q=Open%20Bank — nom, alias, slug yoki kirillcha yozuv bo‘yicha tashkilot. */
export const organizationResolveEndpoint: Endpoint = {
  path: '/resolve',
  method: 'get',
  handler: async (req) => {
    if (!['admin', 'editor', 'author'].includes(roleOf(req))) throw new APIError('Ruxsat yo‘q.', 403)
    const q = String((req.query as Record<string, unknown> | undefined)?.q ?? '').slice(0, 200)
    const text = String((req.query as Record<string, unknown> | undefined)?.text ?? '').slice(0, 50_000)
    const orgs = await resolvableOrganizations(req)
    const pack = (e: ResolvableEntity & { type?: string }) => ({ id: e.id, slug: e.slug, type: e.type, name: e.name })
    return Response.json({
      query: q,
      matches: q ? resolveEntity(q, orgs).map(pack) : [],
      ...(text ? { mentions: findEntityMentions(text, orgs).map((m) => ({ ...pack(m.entity), matched: m.matched })) } : {}),
    })
  },
}

/** Material matni (shu tildagi saqlanayotgan qiymatlar). */
function articleText(data: Record<string, unknown>): string {
  const keyPoints = Array.isArray(data.keyPoints) ? (data.keyPoints as Array<{ text?: unknown; value?: unknown }>).map((k) => String(k?.text ?? k?.value ?? '')) : []
  return [data.title, data.lead, ...keyPoints, lexicalToText(data.body)].filter((x) => typeof x === 'string' && x).join('\n')
}

/**
 * Bog‘lash taklifi (PLAN.md 11 “Tashkilot sahifalari avtomatik to‘ldiriladi”): saqlashda matnda nomi/aliasi uchragan,
 * lekin “Tashkilotlar” / entity maydonlarida yo‘q tashkilotlar `entitySuggestions` ga (shu til) yoziladi. Hech narsa avtomatik bog‘lanmaydi.
 */
export const articleEntitySuggestBeforeChange: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  try {
    // Qisman yangilashda (masalan, faqat holat) yetishmagan maydonlar saqlangan hujjatdan olinadi.
    const doc = { ...((originalDoc as Record<string, unknown> | undefined) ?? {}), ...data }
    const text = articleText(doc)
    if (!text) {
      data.entitySuggestions = []
      return data
    }
    const linked = new Set(
      [doc.organizations, doc.targetEntities, doc.relatedEntities].flatMap((v) => (Array.isArray(v) ? v : [])).map((v) => String(idOf(v))),
    )
    const orgs = await resolvableOrganizations(req)
    data.entitySuggestions = findEntityMentions(text, orgs)
      .filter((m) => !linked.has(String(m.entity.id)))
      .slice(0, 20)
      .map((m) => ({ organization: m.entity.id, matched: m.matched }))
  } catch (err) {
    // Taklif yordamchi xizmat: xato saqlashni to‘xtatmaydi.
    req.payload.logger.warn({ err }, 'entitySuggestions: taklif hisoblanmadi')
  }
  return data
}
