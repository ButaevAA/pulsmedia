import { SITE } from '@/lib/jsonld'
import { datasetVersion, findDataset } from '@/lib/public-api/data'
import { apiGet } from '@/lib/public-api/handler'
import { Params, parseId } from '@/lib/public-api/params'
import { notFound, ok } from '@/lib/public-api/respond'
import { datasetDetail } from '@/lib/public-api/serialize'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

type Ctx = { params: Promise<{ id: string }> }

/** GET /api/v1/datasets/{id}/ — to‘plam metama’lumoti, joriy versiya va manbalar. */
export const GET = apiGet<Ctx>(async (req, { params }) => {
  const lang = new Params(req.url, ['lang']).lang()
  const ds = await findDataset(lang, parseId((await params).id, true))
  if (!ds) throw notFound('No open dataset with this id.')
  return ok(datasetDetail(ds, await datasetVersion(ds), lang, SITE, SITE))
})
