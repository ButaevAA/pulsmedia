import { SITE } from '@/lib/jsonld'
import { datasetObservations, findDataset } from '@/lib/public-api/data'
import { apiGet } from '@/lib/public-api/handler'
import { paginate, Params, parseId } from '@/lib/public-api/params'
import { notFound, ok } from '@/lib/public-api/respond'
import { observationOut } from '@/lib/public-api/serialize'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

type Ctx = { params: Promise<{ id: string }> }

/** GET /api/v1/datasets/{id}/observations/ — kuzatuvlar (entity, from, to davr bo‘yicha filtr). */
export const GET = apiGet<Ctx>(async (req, { params }) => {
  const q = new Params(req.url, ['lang', 'entity', 'from', 'to', 'page', 'limit'], ['entity'])
  const lang = q.lang()
  const p = q.pagination()
  const entities = q.slugList('entity')
  const from = q.text('from', { max: 20 })
  const to = q.text('to', { max: 20 })
  const ds = await findDataset(lang, parseId((await params).id, true))
  if (!ds) throw notFound('No open dataset with this id.')
  const rows = await datasetObservations(lang, ds, { entities, from, to })
  const res = paginate(rows, p)
  return ok(
    res.items.map((o) => observationOut(o, SITE)),
    { ...res.meta, dataset: { id: ds.id, slug: ds.slug, unit: ds.unit, currency: ds.currency ?? null, license: ds.license ?? 'cc-by-4.0' } },
  )
})
