import { buildRss, xmlResponse } from '@/lib/feeds'
import { sectionFeed } from '@/lib/feeds-data'
import { isLocale } from '@/lib/i18n'
import { sectionKeyForSegment } from '@/lib/routes'

export const dynamic = 'force-dynamic'

/** /{til}/{bo‘lim}/rss.xml: bo‘limdagi so‘nggi 50 ta material (PLAN.md 7.9, T7). */
export async function GET(_request: Request, { params }: { params: Promise<{ lang: string; section: string }> }) {
  const { lang, section } = await params
  const key = isLocale(lang) ? sectionKeyForSegment(lang, decodeURIComponent(section)) : undefined
  const feed = key && isLocale(lang) ? await sectionFeed(lang, key) : null
  if (!feed) return new Response('Not found', { status: 404 })
  return xmlResponse(buildRss(feed), 'application/rss+xml')
}
