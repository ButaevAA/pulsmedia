import type { Locale } from '../i18n'
import { articleRef, liveLocalesOf, loc, normText, str, type ArticleRef, type QaArticle } from './common'

/** 3. Metadata muammolari (har nashr qilingan til uchun). Chegaralar — maslahat, Google formulasi emas. */
export const DESCRIPTION_MAX = 160
export const DESCRIPTION_MIN = 50

export type MetadataIssueCode = 'seoTitleMissing' | 'seoDescriptionMissing' | 'titleDuplicate' | 'descriptionDuplicate' | 'coverAlt' | 'descriptionLong' | 'descriptionShort'
export type MetadataIssue = { code: MetadataIssueCode; message: string; /** Takror bo‘lsa — boshqa materiallar. */ others?: (number | string)[] }
export type MetadataRow = ArticleRef & { locale: Locale; issues: MetadataIssue[] }

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Muqova alt matni shu tilda: muqova populyatsiya qilinmagan bo‘lsa undefined (tekshirib bo‘lmaydi). */
function coverAlt(a: QaArticle, l: Locale): string | undefined {
  const c = a.cover
  if (!isObj(c)) return undefined
  return str(loc(c.alt as never, l))
}

export const effectiveTitle = (a: QaArticle, l: Locale) => str(loc(a.seoTitle, l)) || str(loc(a.title, l))
export const effectiveDescription = (a: QaArticle, l: Locale) => str(loc(a.seoDescription, l)) || str(loc(a.lead, l))

export function metadataProblems(published: QaArticle[], sectionKeys?: Map<string, string>): MetadataRow[] {
  const pub = published.filter((a) => a._status === 'published')
  // Amaldagi (sahifada chiqadigan) title/description bo‘yicha takrorlar: til → matn → materiallar.
  const titles = new Map<string, (number | string)[]>()
  const descs = new Map<string, (number | string)[]>()
  const add = (m: Map<string, (number | string)[]>, key: string, id: number | string) => m.set(key, [...(m.get(key) ?? []), id])
  for (const a of pub) {
    for (const l of liveLocalesOf(a)) {
      const t = normText(effectiveTitle(a, l))
      const d = normText(effectiveDescription(a, l))
      if (t) add(titles, `${l}|${t}`, a.id)
      if (d) add(descs, `${l}|${d}`, a.id)
    }
  }

  const rows: MetadataRow[] = []
  for (const a of pub) {
    const ref = articleRef(a, sectionKeys)
    for (const l of liveLocalesOf(a)) {
      const issues: MetadataIssue[] = []
      if (!str(loc(a.seoTitle, l))) issues.push({ code: 'seoTitleMissing', message: 'SEO title yo‘q (sarlavha ishlatiladi).' })
      if (!str(loc(a.seoDescription, l))) issues.push({ code: 'seoDescriptionMissing', message: 'Meta description yo‘q (lead ishlatiladi).' })
      const others = (m: Map<string, (number | string)[]>, text: string) => (m.get(`${l}|${normText(text)}`) ?? []).filter((id) => id !== a.id)
      const t = effectiveTitle(a, l)
      const d = effectiveDescription(a, l)
      const dupT = t ? others(titles, t) : []
      if (dupT.length) issues.push({ code: 'titleDuplicate', message: `Takroriy SEO title (${dupT.length} ta boshqa materialda).`, others: dupT })
      const dupD = d ? others(descs, d) : []
      if (dupD.length) issues.push({ code: 'descriptionDuplicate', message: `Takroriy meta description (${dupD.length} ta boshqa materialda).`, others: dupD })
      if (a.cover != null && coverAlt(a, l) === '') issues.push({ code: 'coverAlt', message: 'Muqova rasmida shu til uchun alt matn yo‘q.' })
      if (d.length > DESCRIPTION_MAX) issues.push({ code: 'descriptionLong', message: `Tavsif uzun: ${d.length} belgi (> ${DESCRIPTION_MAX}).` })
      else if (d.length < DESCRIPTION_MIN) issues.push({ code: 'descriptionShort', message: d ? `Tavsif qisqa: ${d.length} belgi (< ${DESCRIPTION_MIN}).` : 'Tavsif bo‘sh (na meta description, na lead).' })
      if (issues.length) rows.push({ ...ref, locale: l, issues })
    }
  }
  return rows
}

/** Kod bo‘yicha sonlar (umumiy ko‘rinish uchun). */
export function countMetadataIssues(rows: MetadataRow[]): Record<MetadataIssueCode, number> {
  const out: Record<MetadataIssueCode, number> = { seoTitleMissing: 0, seoDescriptionMissing: 0, titleDuplicate: 0, descriptionDuplicate: 0, coverAlt: 0, descriptionLong: 0, descriptionShort: 0 }
  for (const r of rows) for (const i of r.issues) out[i.code]++
  return out
}
