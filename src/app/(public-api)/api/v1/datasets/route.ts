import { SITE } from '@/lib/jsonld'
import { listDatasets } from '@/lib/public-api/data'
import { apiGet } from '@/lib/public-api/handler'
import { paginate, Params } from '@/lib/public-api/params'
import { ok } from '@/lib/public-api/respond'
import { datasetSummary } from '@/lib/public-api/serialize'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

/** GET /api/v1/datasets/ — ochiq litsenziyali Puls Data to‘plamlari. */
export const GET = apiGet(async (req) => {
  const q = new Params(req.url, ['lang', 'page', 'limit'])
  const lang = q.lang()
  const res = paginate(await listDatasets(lang), q.pagination())
  return ok(
    res.items.map((d) => datasetSummary(d, lang, SITE)),
    res.meta,
  )
})
