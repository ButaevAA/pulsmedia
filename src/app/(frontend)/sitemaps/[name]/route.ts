import { buildUrlset, parseSitemapName, xmlResponse } from '@/lib/feeds'
import { sitemapEntries } from '@/lib/feeds-data'

export const dynamic = 'force-dynamic'

/** /sitemaps/{til}-pages.xml va /sitemaps/{til}-articles.xml: faqat nashr qilingan, indekslanadigan canonical URL’lar. */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const parsed = parseSitemapName((await params).name)
  if (!parsed) return new Response('Not found', { status: 404 })
  return xmlResponse(buildUrlset(await sitemapEntries(parsed.locale, parsed.kind)))
}
