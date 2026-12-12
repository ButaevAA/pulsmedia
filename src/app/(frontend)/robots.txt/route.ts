import { buildRobots, textResponse } from '@/lib/feeds'
import { getFeedSettings } from '@/lib/feeds-data'

export const dynamic = 'force-dynamic'

/** robots.txt Sayt sozlamalaridan (PLAN.md 7.8, T2). Indekslash o‘chirgichi o‘chiq bo‘lsa — hamma uchun Disallow: /. */
export async function GET() {
  try {
    const s = await getFeedSettings()
    return textResponse(buildRobots({ site: s.site, indexingEnabled: s.indexingEnabled, crawlers: s.crawlers }))
  } catch (err) {
    // Sozlamalarni o‘qib bo‘lmasa “hammasi yopiq” emas, vaqtinchalik xato (botlar keyinroq qayta so‘raydi).
    console.error('[robots.txt]', err)
    return new Response('Service unavailable', { status: 503, headers: { 'Retry-After': '300' } })
  }
}
