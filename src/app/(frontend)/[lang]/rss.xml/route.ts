import { buildRss, xmlResponse } from '@/lib/feeds'
import { languageFeed } from '@/lib/feeds-data'
import { isLocale } from '@/lib/i18n'

export const dynamic = 'force-dynamic'

/** /{til}/rss.xml: shu tildagi so‘nggi 50 ta material (PLAN.md 7.9, T7). */
export async function GET(_request: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLocale(lang)) return new Response('Not found', { status: 404 })
  return xmlResponse(buildRss(await languageFeed(lang)), 'application/rss+xml')
}
