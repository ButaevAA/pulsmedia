/**
 * Tuzatishlar sahifasi (V26 #/corrections) uchun sof mantiq: materiallardagi “Tuzatish izohi”dan qatorlar.
 * Sana — “Mazmunli yangilanish” (contentUpdatedAt), bo‘lmasa nashr vaqti; eng yangisi birinchi.
 */
export type CorrectionSource = {
  id: number
  title?: string | null
  correctionNote?: string | null
  contentUpdatedAt?: string | null
  publishedAt?: string | null
}

export type CorrectionRow<T extends CorrectionSource = CorrectionSource> = { article: T; note: string; at: string | null }

export function correctionRows<T extends CorrectionSource>(articles: T[]): CorrectionRow<T>[] {
  return articles
    .map((article) => ({ article, note: (article.correctionNote ?? '').trim(), at: article.contentUpdatedAt || article.publishedAt || null }))
    .filter((r) => r.note && r.article.title)
    .sort((a, b) => (b.at ? Date.parse(b.at) : 0) - (a.at ? Date.parse(a.at) : 0) || b.article.id - a.article.id)
}
