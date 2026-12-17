import { locales } from '../lib/i18n'
import { applyCachePlan, homeCachePaths } from '../lib/revalidation'

/**
 * Butun sayt cache’ini yangilash: barcha tillardagi barcha sahifalar qayta yig‘iladi. Faqat kam
 * o‘zgaradigan, ko‘p sahifada ko‘rinadigan ma’lumotlar uchun (mavzular, lug‘at, info sahifalar).
 * Maqola nashri bunga tegmaydi: u faqat o‘z sahifalarini yangilaydi (hooks/articles.ts).
 */
export async function revalidateSite(): Promise<void> {
  try {
    const { revalidatePath } = await import('next/cache')
    revalidatePath('/', 'layout')
  } catch {
    // Next.js tashqarisida (CLI, seed) cache yo‘q.
  }
}

/** Faqat bosh sahifalar (/uz/, /ru/, /en/): Homepage global nashr qilinganda. */
export async function revalidateHome(): Promise<void> {
  await applyCachePlan({ paths: homeCachePaths(locales), patterns: [] })
}
