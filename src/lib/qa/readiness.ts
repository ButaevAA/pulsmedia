import { locales, type Locale } from '../i18n'
import { articleRef, type ArticleRef, type QaArticle } from './common'

/** 2. Nashrga tayyorlik muammolari: saqlangan `readiness` (to‘suvchi va ogohlantirishlar) + har til SEO/GEO bali (bo‘lsa). */
export type ScorePair = { seo: number | null; geo: number | null }
export type ReadinessRow = ArticleRef & {
  status: string | null
  articleStatus: string | null
  workflow: string | null
  blockingCount: number
  warningsCount: number
  /** Birinchi xabarlar (avval to‘suvchilar), til belgisi bilan. */
  messages: { kind: 'blocking' | 'warning'; text: string }[]
  scores: Record<Locale, ScorePair> | null
  /** Eng past ball (saralash uchun); ball yo‘q bo‘lsa null. */
  minScore: number | null
  checkedAt: string | null
}

type Issue = { code?: unknown; locale?: unknown; message?: unknown }
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null)

/** `seo` qiymati son, `{ score }`, `{ total }` yoki `{ value }` bo‘lishi mumkin. */
function scoreOf(v: unknown): number | null {
  const n = num(v)
  if (n != null) return n
  if (isObj(v)) return num(v.score) ?? num(v.total) ?? num(v.value) ?? num(v.auto)
  return null
}

function pairOf(v: unknown): ScorePair | null {
  if (!isObj(v)) return null
  const seo = scoreOf(v.seo) ?? scoreOf(v.seoScore) ?? scoreOf(v.seoAuto)
  const geo = scoreOf(v.geo) ?? scoreOf(v.geoScore) ?? scoreOf(v.geoAuto)
  return seo == null && geo == null ? null : { seo, geo }
}

/**
 * Har til SEO/GEO bali. Ballar boshqa ish (“gate”) tomonidan `readiness` ichiga qo‘shiladi; aniq shakl hali qotmagan,
 * shuning uchun bir nechta ehtimoliy joy tekshiriladi: readiness[l], readiness.scores[l], readiness.locales[l],
 * readiness.seoGeo[l], readiness.byLocale[l], readiness.perLocale[l] (va `scores.seo[l]` / `scores.geo[l]`).
 * Hech narsa topilmasa null (jadvalda “—”).
 */
export function extractScores(readiness: unknown): Record<Locale, ScorePair> | null {
  if (!isObj(readiness)) return null
  const containers = [readiness, readiness.scores, readiness.locales, readiness.seoGeo, readiness.byLocale, readiness.perLocale, readiness.quality]
  const out = {} as Record<Locale, ScorePair>
  let found = false
  for (const l of locales) {
    let pair: ScorePair | null = null
    for (const c of containers) {
      if (!isObj(c)) continue
      pair = pairOf(c[l])
      if (pair) break
    }
    if (!pair) {
      // { seo: { uz: 8.5 }, geo: { uz: 9 } } shakli
      for (const c of containers) {
        if (!isObj(c) || !(isObj(c.seo) || isObj(c.geo))) continue
        const seo = isObj(c.seo) ? scoreOf(c.seo[l]) : null
        const geo = isObj(c.geo) ? scoreOf(c.geo[l]) : null
        if (seo != null || geo != null) {
          pair = { seo, geo }
          break
        }
      }
    }
    out[l] = pair ?? { seo: null, geo: null }
    if (pair) found = true
  }
  return found ? out : null
}

const issues = (v: unknown): Issue[] => (Array.isArray(v) ? v.filter(isObj) : [])
const text = (i: Issue) => {
  const m = typeof i.message === 'string' ? i.message : String(i.code ?? '')
  return typeof i.locale === 'string' ? `${i.locale.toUpperCase()}: ${m}` : m
}

export function readinessProblems(articles: QaArticle[], sectionKeys?: Map<string, string>, maxMessages = 3): ReadinessRow[] {
  const rows: ReadinessRow[] = []
  for (const a of articles) {
    const r = isObj(a.readiness) ? a.readiness : null
    if (!r) continue
    const blocking = issues(r.blocking)
    const warnings = issues(r.warnings)
    if (!blocking.length && !warnings.length) continue
    const scores = extractScores(r)
    const all = scores ? locales.flatMap((l) => [scores[l].seo, scores[l].geo]).filter((n): n is number => n != null) : []
    rows.push({
      ...articleRef(a, sectionKeys),
      status: typeof r.status === 'string' ? r.status : null,
      articleStatus: a._status ?? null,
      workflow: a.workflow ?? null,
      blockingCount: blocking.length,
      warningsCount: warnings.length,
      messages: [...blocking.map((i) => ({ kind: 'blocking' as const, text: text(i) })), ...warnings.map((i) => ({ kind: 'warning' as const, text: text(i) }))].slice(0, maxMessages),
      scores,
      minScore: all.length ? Math.min(...all) : null,
      checkedAt: typeof r.checkedAt === 'string' ? r.checkedAt : null,
    })
  }
  // Eng past ball birinchi; ballsizlar keyin — to‘suvchilar soni, so‘ng ogohlantirishlar bo‘yicha.
  return rows.sort((x, y) => {
    if (x.minScore != null && y.minScore != null && x.minScore !== y.minScore) return x.minScore - y.minScore
    if ((x.minScore == null) !== (y.minScore == null)) return x.minScore == null ? 1 : -1
    return y.blockingCount - x.blockingCount || y.warningsCount - x.warningsCount || String(x.id).localeCompare(String(y.id), undefined, { numeric: true })
  })
}

export const READINESS_STATUS_LABEL: Record<string, string> = { ready: 'Tayyor', review: 'Tekshirish kerak', fix: 'Tuzatish kerak' }
