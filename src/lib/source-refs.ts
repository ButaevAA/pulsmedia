import type { Payload, PayloadRequest } from 'payload'

import { classifySource, hostOf, normalizeUrl, type SourceKind } from './sources'

type Org = { id: number | string; website?: string | null }
export type ResolvedSource = { id: number | string; kind: SourceKind }

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id?: unknown }).id : v) as number | string | null | undefined

/**
 * URL bo‘yicha `sources` hujjatini topadi yoki yaratadi (normalizatsiya qilingan URL — yagona kalit).
 * Yangi hujjat: nom — berilgan nashr nomi (bo‘lmasa host), kind/sourceType — classifySource taxmini,
 * tashkilotning o‘z sayti bo‘lsa organization ham bog‘lanadi.
 */
export async function findOrCreateSource(
  payload: Payload,
  input: { url: string; name?: string | null },
  req?: Partial<PayloadRequest>,
): Promise<ResolvedSource | null> {
  const url = normalizeUrl(input.url)
  const host = hostOf(url)
  if (!url || !host) return null
  const found = await payload.find({ collection: 'sources', where: { url: { equals: url } }, limit: 1, depth: 0, req, overrideAccess: true })
  const existing = found.docs[0] as { id: number | string; kind?: SourceKind | null } | undefined
  if (existing) return { id: existing.id, kind: existing.kind ?? 'secondary' }

  // Tashkilotning o‘z domeni: website’da shu host uchraganlar, keyin aniq tekshiruv.
  const bare = host.split('.').slice(-2).join('.')
  const orgs = (await payload.find({ collection: 'organizations', where: { website: { like: bare } }, limit: 50, depth: 0, req, overrideAccess: true, locale: 'uz' }))
    .docs as unknown as Org[]
  const c = classifySource(url, orgs.map((o) => o.website))
  const created = await payload.create({
    collection: 'sources',
    data: {
      name: String(input.name ?? '').trim() || host,
      url,
      kind: c.kind,
      sourceType: c.sourceType,
      organization: c.orgIndex >= 0 ? (orgs[c.orgIndex].id as number) : undefined,
    },
    req,
    overrideAccess: true,
  })
  return { id: created.id, kind: c.kind }
}

type SourceRow = { name?: string | null; url?: string | null; ref?: unknown; kind?: SourceKind | null }
type FactRow = { sourceUrl?: string | null; sourceRef?: unknown }

/**
 * Material qatorlarida `ref` / `sourceRef` bo‘sh, URL bor bo‘lsa — mos manbani bog‘laydi (muharrir nom + URL yozishda davom etadi).
 * Faqat bo‘sh maydonlar to‘ldiriladi: mavjud qator, URL va qo‘lda tanlangan ref o‘zgarmaydi.
 */
export async function linkArticleSources(payload: Payload, data: { sources?: unknown; facts?: unknown }, req?: Partial<PayloadRequest>): Promise<void> {
  const cache = new Map<string, ResolvedSource | null>()
  const resolve = async (url: string, name?: string | null) => {
    const key = normalizeUrl(url)
    if (!cache.has(key)) cache.set(key, await findOrCreateSource(payload, { url, name }, req))
    return cache.get(key) ?? null
  }
  if (Array.isArray(data.sources)) {
    for (const row of data.sources as SourceRow[]) {
      if (!row || typeof row !== 'object' || !row.url) continue
      if (!idOf(row.ref)) {
        const s = await resolve(row.url, row.name)
        if (s) row.ref = s.id
        if (s && !row.kind) row.kind = s.kind
      }
    }
  }
  if (Array.isArray(data.facts)) {
    for (const row of data.facts as FactRow[]) {
      if (!row || typeof row !== 'object' || !row.sourceUrl || idOf(row.sourceRef)) continue
      const s = await resolve(row.sourceUrl)
      if (s) row.sourceRef = s.id
    }
  }
}
