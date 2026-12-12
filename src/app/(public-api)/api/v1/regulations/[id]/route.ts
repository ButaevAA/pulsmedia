import { SITE } from '@/lib/jsonld'
import { getRegulation } from '@/lib/public-api/data'
import { apiGet } from '@/lib/public-api/handler'
import { Params, parseId } from '@/lib/public-api/params'
import { notFound, ok } from '@/lib/public-api/respond'
import { regulationDetail } from '@/lib/public-api/serialize'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

type Ctx = { params: Promise<{ id: string }> }

/** GET /api/v1/regulations/{id}/ — bitta hujjat (ID yoki slug). */
export const GET = apiGet<Ctx>(async (req, { params }) => {
  const lang = new Params(req.url, ['lang']).lang()
  const r = await getRegulation(lang, parseId((await params).id, true))
  if (!r) throw notFound('No published regulation with this id in this language.')
  return ok(regulationDetail(r, lang, SITE))
})
