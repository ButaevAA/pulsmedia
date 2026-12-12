import { buildSitemapIndex, xmlResponse } from '@/lib/feeds'
import { sitemapIndexRefs } from '@/lib/feeds-data'

export const dynamic = 'force-dynamic'

/** Sitemap indeksi: har til uchun sahifalar va maqolalar sitemaplari (PLAN.md 7.1). */
export async function GET() {
  return xmlResponse(buildSitemapIndex(await sitemapIndexRefs()))
}
