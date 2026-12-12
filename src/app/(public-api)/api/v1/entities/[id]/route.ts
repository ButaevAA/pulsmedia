import { SITE } from '@/lib/jsonld'
import { getEntity } from '@/lib/public-api/data'
import { apiGet } from '@/lib/public-api/handler'
import { Params, parseId } from '@/lib/public-api/params'
import { notFound, ok } from '@/lib/public-api/respond'
import { entityDetail } from '@/lib/public-api/serialize'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

type Ctx = { params: Promise<{ id: string }> }

/** GET /api/v1/entities/{id}/ — tashkilot (ID yoki slug). */
export const GET = apiGet<Ctx>(async (req, { params }) => {
  const lang = new Params(req.url, ['lang']).lang()
  const o = await getEntity(lang, parseId((await params).id, true))
  if (!o) throw notFound('No organization with this id.')
  return ok(entityDetail(o, lang, SITE))
})
