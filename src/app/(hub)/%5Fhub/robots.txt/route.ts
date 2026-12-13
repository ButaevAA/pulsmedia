import { textResponse } from '@/lib/feeds'
import { buildHubRobots, hubSite } from '@/lib/hub'
import { getFeedSettings } from '@/lib/feeds-data'

export const dynamic = 'force-dynamic'

/** Hub robots.txt (hub hostida /robots.txt → shu yer): asosiy sayt bilan bir xil indekslash o‘chirgichi. */
export async function GET() {
  try {
    const s = await getFeedSettings()
    return textResponse(buildHubRobots({ hub: hubSite(), indexingEnabled: s.indexingEnabled }))
  } catch (err) {
    console.error('[hub robots.txt]', err)
    return new Response('Service unavailable', { status: 503, headers: { 'Retry-After': '300' } })
  }
}
