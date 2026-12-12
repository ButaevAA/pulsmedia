import { lexicalToText } from '../lexical'
import { href } from '../routes'
import { locales, type Locale } from '../i18n'
import { adminAuthorUrl, articleRef, DAY_MS, loc, str, type ArticleRef, type QaArticle, type QaAuthor } from './common'

/** 5. Qayta tekshiriladigan materiallar va profillar (PLAN.md 7.5 “eskirgan manba, uzoq tekshirilmagan bio”). */
export const STALE_DAYS = 180

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const time = (v: unknown): number | null => {
  if (typeof v !== 'string' || !v) return null
  const t = Date.parse(v)
  return Number.isFinite(t) ? t : null
}

export type StaleArticleRow = ArticleRef & {
  total: number
  missing: number
  old: number
  /** Eng eski tekshiruv sanasi (ISO), bo‘lsa. */
  oldest: string | null
  reason: string
}

/** Manba qatori yoki bog‘langan Manbalar yozuvidagi tekshiruv sanasi (articles.sources[].checkedAt, keyin ref.lastCheckedAt). */
function checkedOf(row: { checkedAt?: string | null; ref?: unknown; sourceRef?: unknown }): number | null {
  const own = time(row.checkedAt)
  if (own != null) return own
  const ref = isObj(row.ref) ? row.ref : isObj(row.sourceRef) ? row.sourceRef : null
  return ref ? time(ref.lastCheckedAt) : null
}

export function staleArticles(published: QaArticle[], now: Date, sectionKeys?: Map<string, string>, days = STALE_DAYS): StaleArticleRow[] {
  const limit = now.getTime() - days * DAY_MS
  const rows: StaleArticleRow[] = []
  for (const a of published) {
    if (a._status !== 'published') continue
    const items = [...(a.sources ?? []), ...(a.facts ?? [])]
    const times = items.map(checkedOf)
    const missing = times.filter((t) => t == null).length
    const known = times.filter((t): t is number => t != null)
    const old = known.filter((t) => t < limit).length
    const oldestT = known.length ? Math.min(...known) : null
    let reason = ''
    if (!items.length) reason = 'Manba ham, fakt ham kiritilmagan.'
    else if (missing || old) reason = [missing && `${missing} ta qatorda tekshiruv sanasi yo‘q`, old && `${old} ta qator ${days} kundan oldin tekshirilgan`].filter(Boolean).join('; ') + '.'
    if (!reason) continue
    rows.push({ ...articleRef(a, sectionKeys), total: items.length, missing, old, oldest: oldestT != null ? new Date(oldestT).toISOString() : null, reason })
  }
  return rows.sort((x, y) => (x.oldest ?? '').localeCompare(y.oldest ?? '') || String(x.id).localeCompare(String(y.id), undefined, { numeric: true }))
}

export type StaleAuthorRow = {
  id: number | string
  name: string
  slug: string
  adminUrl: string
  publicUrl: string | null
  isFounder: boolean
  kind: string | null
  /** Qisqa bio bo‘sh tillar. */
  shortBioMissing: Locale[]
  /** To‘liq bio bo‘sh tillar. */
  bioMissing: Locale[]
  bioReviewedAt: string | null
  /** Bio hech tekshirilmagan yoki STALE_DAYS dan eski. */
  reviewStale: boolean
}

export function staleAuthors(authors: QaAuthor[], now: Date, days = STALE_DAYS): StaleAuthorRow[] {
  const limit = now.getTime() - days * DAY_MS
  const rows: StaleAuthorRow[] = []
  for (const a of authors) {
    const shortBioMissing = locales.filter((l) => !str(loc(a.shortBio, l)))
    const bioMissing = locales.filter((l) => !lexicalToText(loc(a.bio, l)).trim())
    if (!shortBioMissing.length && !bioMissing.length) continue
    const reviewed = time(a.bioReviewedAt)
    const slug = str(a.slug)
    const name = locales.map((l) => str(loc(a.name, l))).find(Boolean) || slug || `#${a.id}`
    rows.push({
      id: a.id,
      name,
      slug,
      adminUrl: adminAuthorUrl(a.id),
      publicUrl: slug ? href('uz', 'authors', slug) : null,
      isFounder: !!a.isFounder,
      kind: a.kind ?? null,
      shortBioMissing,
      bioMissing,
      bioReviewedAt: a.bioReviewedAt ?? null,
      reviewStale: reviewed == null || reviewed < limit,
    })
  }
  // Asoschi profili birinchi (PLAN.md 7.3), keyin ko‘proq bo‘sh tillar.
  return rows.sort((x, y) => Number(y.isFounder) - Number(x.isFounder) || y.shortBioMissing.length + y.bioMissing.length - (x.shortBioMissing.length + x.bioMissing.length) || x.name.localeCompare(y.name))
}
