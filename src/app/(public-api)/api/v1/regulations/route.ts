import { SITE } from '@/lib/jsonld'
import { DOC_STATUSES, DOC_TYPES } from '@/lib/public-api/constants'
import { listRegulations } from '@/lib/public-api/data'
import { apiGet } from '@/lib/public-api/handler'
import { pageMeta, Params } from '@/lib/public-api/params'
import { ok } from '@/lib/public-api/respond'
import { regulationSummary } from '@/lib/public-api/serialize'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

/** GET /api/v1/regulations/ — nashr qilingan hujjatlar va regulyatsiya. */
export const GET = apiGet(async (req) => {
  const q = new Params(req.url, ['lang', 'doc_type', 'status', 'issuer', 'page', 'limit'])
  const lang = q.lang()
  const p = q.pagination()
  const res = await listRegulations(lang, { docType: q.oneOf('doc_type', DOC_TYPES), status: q.oneOf('status', DOC_STATUSES), issuer: q.slug('issuer') }, p)
  const now = new Date()
  return ok(
    res.docs.map((r) => regulationSummary(r, lang, SITE, now)),
    pageMeta(p, res.total),
  )
})
