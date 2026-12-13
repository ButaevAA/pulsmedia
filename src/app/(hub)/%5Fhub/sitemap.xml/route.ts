import { buildUrlset, xmlResponse } from '@/lib/feeds'
import { hubSitemap } from '@/lib/hub-data'

export const dynamic = 'force-dynamic'

/** Hub sitemap’i (hub hostida /sitemap.xml → shu yer): faqat indekslanadigan hub sahifalari. */
export async function GET() {
  return xmlResponse(buildUrlset(await hubSitemap()))
}
