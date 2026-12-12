import { buildRss, xmlResponse } from '@/lib/feeds'
import { topicFeed } from '@/lib/feeds-data'
import { isLocale } from '@/lib/i18n'
import { keyForSegment } from '@/lib/routes'

export const dynamic = 'force-dynamic'

/** /{til}/mavzu/{slug}/rss.xml: mavzu dossyesidagi so‘nggi 50 ta material (PLAN.md 7.9, T7). */
export async function GET(_request: Request, { params }: { params: Promise<{ lang: string; section: string; slug: string }> }) {
  const { lang, section, slug } = await params
  const isTopic = isLocale(lang) && keyForSegment(lang, decodeURIComponent(section)) === 'topic'
  const feed = isTopic ? await topicFeed(lang, decodeURIComponent(slug)) : null
  if (!feed) return new Response('Not found', { status: 404 })
  return xmlResponse(buildRss(feed), 'application/rss+xml')
}
