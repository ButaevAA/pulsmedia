import type { PayloadHandler } from 'payload'

import { toCsv } from '../geo/csv'
import { canSeeQa } from '../qa/report'
import { parseStatsFilters, STATS_CSV_HEADER, statsCsvRows } from './core'
import { loadStatsReport } from './query'

/**
 * Maqolalar statistikasi CSV (faqat muharrir va admin, aks holda 403):
 * GET /api/analytics-daily/article-stats/?from=YYYY-MM-DD&to=YYYY-MM-DD&locale=uz|ru|en&section=ID&author=ID&sort=-views
 * Admin “Statistika” jadvali bilan bir xil qatorlar (MAX_ROWS chegarasisiz). UTF-8 BOM, formula injection’dan himoya.
 */
export const articleStatsCsvHandler: PayloadHandler = async (req) => {
  if (!canSeeQa(req.user)) return Response.json({ error: 'Forbidden' }, { status: 403 })
  const url = new URL(req.url ?? 'http://localhost/', 'http://localhost')
  const f = parseStatsFilters(Object.fromEntries(url.searchParams.entries()))
  const r = await loadStatsReport(req.payload, f)
  const body = toCsv(STATS_CSV_HEADER, statsCsvRows(r.rows, f, r.since))
  const name = `article-stats_${f.from}_${f.to}${f.locale === 'all' ? '' : `_${f.locale}`}.csv`
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
