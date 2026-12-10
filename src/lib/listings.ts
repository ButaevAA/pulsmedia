import 'server-only'

import type { Article } from '@/payload-types'

import { isLiveIn, payloadClient, recentPool } from './articles'
import type { Locale } from './i18n'

/**
 * Muharrir tanlovi sahifasi (V26 #/editors): Homepage global’dagi tanlov muharrir tartibida,
 * faqat shu tilda nashr qilinganlari. Bo‘sh bo‘lsa — eng yangi yangilik bo‘lmagan materiallar.
 */
export async function getEditorsPicks(locale: Locale): Promise<Article[]> {
  const payload = await payloadClient()
  const g = await payload.findGlobal({ slug: 'homepage', locale, depth: 2 })
  const picked = (g.editorsPicks ?? []).filter(
    (a): a is Article => !!a && typeof a === 'object' && a._status !== 'draft' && isLiveIn(a, locale),
  )
  if (picked.length) return picked
  return (await recentPool(locale)).filter((a) => a.format !== 'news').slice(0, 6)
}
