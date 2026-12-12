import { locales, type Locale } from '../i18n'
import { articleRef, liveLocalesOf, loc, str, type ArticleRef, type QaArticle } from './common'

/** 1. Yetishmayotgan tarjimalar: nashr qilingan, lekin hamma tilda live bo‘lmagan materiallar. */
export type MissingTranslationRow = ArticleRef & {
  live: Locale[]
  missing: Locale[]
  /** Har til uchun “Ushbu til holati” (missing / draft / review / ready); bo‘sh bo‘lsa null. */
  statuses: Record<Locale, string | null>
}

export function missingTranslations(published: QaArticle[], sectionKeys?: Map<string, string>): MissingTranslationRow[] {
  const rows: MissingTranslationRow[] = []
  for (const a of published) {
    if (a._status !== 'published') continue
    const live = liveLocalesOf(a)
    const missing = locales.filter((l) => !live.includes(l))
    if (!missing.length) continue
    const statuses = Object.fromEntries(locales.map((l) => [l, str(loc(a.translationStatus, l)) || null])) as Record<Locale, string | null>
    rows.push({ ...articleRef(a, sectionKeys), live, missing, statuses })
  }
  // Ko‘proq til yetishmaydiganlar yuqorida, keyin id bo‘yicha barqaror tartib.
  return rows.sort((x, y) => y.missing.length - x.missing.length || String(x.id).localeCompare(String(y.id), undefined, { numeric: true }))
}

export const TRANSLATION_STATUS_LABEL: Record<string, string> = { missing: 'Yo‘q', draft: 'Draft', review: 'Tahrirda', ready: 'Tayyor' }
