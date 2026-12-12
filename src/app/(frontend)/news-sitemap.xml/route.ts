import { buildNewsSitemap, xmlResponse } from '@/lib/feeds'
import { getFeedSettings, newsEntries } from '@/lib/feeds-data'

export const dynamic = 'force-dynamic'

/** Google News sitemap: oxirgi 2 kunda nashr qilingan maqolalar, ko‘pi bilan 1000 ta (PLAN.md 7.8). */
export async function GET() {
  const [entries, settings] = await Promise.all([newsEntries(), getFeedSettings()])
  return xmlResponse(buildNewsSitemap(entries, settings.siteName))
}
