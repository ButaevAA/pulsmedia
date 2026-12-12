import type { Locale } from './i18n'
import { locales } from './i18n'
import type { Issue, Readiness } from './readiness'
import { claimKind, sourceKind, type Criterion, type LocaleScore, type ScoreArticle, type Scores } from './seo-geo-score'

/**
 * SEO/GEO Quality Gate (PLAN.md 12.2 qaror 1; addendum 4.4; AC-04).
 *
 * Qoida: nashr qilinadigan har til uchun avtomatik SEO va GEO bali ≥ 9 bo‘lishi kerak, YOKI muharrir/admin
 * shu ball uchun ≥ 9 baho va izoh (kamida REVIEW_NOTE_MIN belgi) beradi — bu avtomatik kamchilikni bekor
 * qilish (override) va `seo-geo-audits` jurnaliga “override” deb yoziladi.
 * Critical blocker (nashrga tayyorlikdagi barcha to‘suvchilar: jiddiy faktik xato belgisi, yangilik faktlari
 * uchun birlamchi dalil yo‘qligi, noto‘g‘ri canonical / indekslash, noindex / nosnippet, tarjima qilinmagan til
 * va h.k.) balldan qat’i nazar nashrni to‘xtatadi; tahrirchi bahosi uni bekor qilmaydi.
 */
export const SCORE_MIN = 9
export const REVIEW_NOTE_MIN = 10

export type EditorReview = {
  seoScore?: number | null
  geoScore?: number | null
  notes?: string | null
  majorIssue?: boolean | null
  reviewedBy?: unknown
  reviewedAt?: string | null
}
export type GateResult = 'pass' | 'override' | 'blocked'
export type GateDecision = {
  locale: Locale
  result: GateResult
  autoSeo: number | null
  autoGeo: number | null
  editorSeo: number | null
  editorGeo: number | null
  /** Tahrirchi bahosi bilan bekor qilingan avtomatik kamchiliklar. */
  overridden: Array<'seo' | 'geo'>
  /** Nashrni to‘xtatgan sabablar (critical blocker va ball). */
  reasons: string[]
}

const NEWS_FORMATS = new Set(['news', 'digest', 'update'])
const fmt = (n: number) => String(Math.round(n * 100) / 100)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
/** Tahrirchi bahosi: 0–10, 0.5 qadam. true — to‘g‘ri; matn — xato. */
export const reviewScoreValid = (v: unknown): true | string =>
  v == null || (typeof v === 'number' && v >= 0 && v <= 10 && Number.isInteger(v * 2)) ? true : 'Baho 0 dan 10 gacha, 0.5 qadam bilan.'
export const reviewNoteOk = (notes: string | null | undefined) => (notes ?? '').trim().length >= REVIEW_NOTE_MIN

/**
 * Qo‘shimcha critical blocker’lar (nashrga tayyorlik qoidalaridan tashqari):
 * - tahrirchi “jiddiy faktik xato” belgisini qo‘ygan til;
 * - yangilik formatidagi faktlar birlamchi dalilsiz (fakt manbasi yo‘q yoki birlamchi manba yo‘q).
 */
export function criticalIssues(a: ScoreArticle, reviews: Partial<Record<Locale, EditorReview | null | undefined>>): Issue[] {
  const out: Issue[] = []
  for (const l of locales) {
    if (reviews[l]?.majorIssue) out.push({ code: 'majorIssue', locale: l, message: 'Tahrirchi jiddiy faktik xato belgilagan: xato tuzatilib, belgi olinmaguncha nashr qilinmaydi.' })
  }
  if (NEWS_FORMATS.has(a.format ?? '')) {
    const facts = (a.facts ?? []).filter((f) => claimKind(f.claimType) === 'fact')
    const noEvidence = facts.filter((f) => !f.sourceRef && !/^https?:\/\//i.test((f.sourceUrl ?? '').trim())).length
    if (noEvidence) out.push({ code: 'primaryEvidence', message: `Yangilik faktlari uchun dalil yo‘q: ${noEvidence} ta faktga manba bog‘lanmagan.` })
    // Manba turi ma’lum bo‘lsa (belgilangan), faktli yangilikda kamida bitta birlamchi manba bo‘lishi shart.
    const kinds = (a.sources ?? []).map(sourceKind)
    if (facts.length && kinds.some((k) => !k.inferred) && !kinds.some((k) => k.kind === 'primary')) {
      out.push({ code: 'primaryEvidence', message: 'Yangilik faktlari uchun birlamchi manba yo‘q (barcha manbalar ikkilamchi).' })
    }
  }
  return out
}

const shortfall = (cs: Criterion[]) =>
  cs
    .filter((c) => c.points < c.max)
    .map((c) => `${c.label} ${fmt(c.points)}/${fmt(c.max)}`)
    .join('; ')

/** Bitta til bo‘yicha qaror. `critical` — shu tilga tegishli to‘suvchilar (tilsiz umumiylar ham). */
export function gateLocale(locale: Locale, score: LocaleScore | undefined, review: EditorReview | null | undefined, critical: Issue[]): GateDecision {
  const autoSeo = score ? score.seo : null
  const autoGeo = score ? score.geo : null
  const editorSeo = num(review?.seoScore)
  const editorGeo = num(review?.geoScore)
  const noteOk = reviewNoteOk(review?.notes)
  const reasons = critical.map((i) => i.message)
  const overridden: GateDecision['overridden'] = []
  const check = (kind: 'seo' | 'geo', auto: number | null, editor: number | null) => {
    if (auto != null && auto >= SCORE_MIN) return
    if (editor != null && editor >= SCORE_MIN && noteOk) {
      overridden.push(kind)
      return
    }
    const label = kind === 'seo' ? 'SEO' : 'GEO'
    const crit = score ? shortfall(kind === 'seo' ? score.criteria.seo : score.criteria.geo) : ''
    const editorPart = editor != null && editor >= SCORE_MIN && !noteOk ? ` Tahrirchi bahosi ${fmt(editor)} izohsiz (kamida ${REVIEW_NOTE_MIN} belgi) — hisobga olinmadi.` : ''
    reasons.push(`${label} bali ${auto == null ? '—' : fmt(auto)}/10 (kamida ${SCORE_MIN} kerak)${crit ? `: ${crit}` : ''}.${editorPart}`)
  }
  check('seo', autoSeo, editorSeo)
  check('geo', autoGeo, editorGeo)
  const result: GateResult = reasons.length ? 'blocked' : overridden.length ? 'override' : 'pass'
  return { locale, result, autoSeo, autoGeo, editorSeo, editorGeo, overridden, reasons }
}

/** Ball bo‘yicha nashrga tayyorlik to‘suvchilari (shu tilning blok xabari, kamchilikli mezonlar bilan). */
function scoreIssues(d: GateDecision, score: LocaleScore | undefined): Issue[] {
  const out: Issue[] = []
  for (const kind of ['seo', 'geo'] as const) {
    const auto = kind === 'seo' ? d.autoSeo : d.autoGeo
    if ((auto != null && auto >= SCORE_MIN) || d.overridden.includes(kind)) continue
    const reason = d.reasons.find((r) => r.startsWith(kind === 'seo' ? 'SEO bali' : 'GEO bali'))
    out.push({
      code: kind === 'seo' ? 'seoScore' : 'geoScore',
      locale: d.locale,
      message: `${reason ?? `${kind.toUpperCase()} bali past.`}${score?.tasks.length ? ' Tuzatish vazifalari “Nashrga tayyorlik” yorlig‘ida.' : ''}`,
    })
  }
  return out
}

export type GateState = Partial<Record<Locale, Pick<GateDecision, 'result' | 'overridden' | 'reasons' | 'editorSeo' | 'editorGeo'>>>

/**
 * Nashrga tayyorlik natijasiga Quality Gate’ni qo‘shadi: critical blocker’lar va (nashr qilinadigan tillar uchun)
 * ball to‘suvchilari `blocking`ga tushadi; holat va nashr tillari qayta hisoblanadi.
 * Qarorlar — `readyLocales` (nashr qilinadigan) tillar bo‘yicha.
 */
export function applyGate(
  readiness: Readiness,
  scores: Scores,
  reviews: Partial<Record<Locale, EditorReview | null | undefined>>,
  a: ScoreArticle,
): { readiness: Readiness; decisions: GateDecision[] } {
  const extra = criticalIssues(a, reviews)
  const blocking: Issue[] = [...readiness.blocking, ...extra]
  const decisions: GateDecision[] = []
  for (const l of readiness.readyLocales) {
    const critical = blocking.filter((i) => !i.locale || i.locale === l)
    const d = gateLocale(l, scores[l], reviews[l], critical)
    decisions.push(d)
    blocking.push(...scoreIssues(d, scores[l]))
  }
  const status: Readiness['status'] = blocking.length ? 'fix' : readiness.warnings.length ? 'review' : 'ready'
  return {
    readiness: { ...readiness, blocking, status, publishLocales: blocking.length ? [] : readiness.readyLocales },
    decisions,
  }
}

/** Saqlash uchun ixcham holat (readiness.gate). */
export const gateState = (decisions: GateDecision[]): GateState =>
  Object.fromEntries(decisions.map((d) => [d.locale, { result: d.result, overridden: d.overridden, reasons: d.reasons, editorSeo: d.editorSeo, editorGeo: d.editorGeo }]))
