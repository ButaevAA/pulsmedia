import { SITE } from '@/lib/jsonld'
import { ENTITY_TYPES } from '@/lib/public-api/constants'
import { listEntities } from '@/lib/public-api/data'
import { apiGet } from '@/lib/public-api/handler'
import { Params } from '@/lib/public-api/params'
import { ok } from '@/lib/public-api/respond'
import { entitySummary } from '@/lib/public-api/serialize'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

/** GET /api/v1/entities/ — tashkilotlar (q: nom, alias, slug yoki transliteratsiya). */
export const GET = apiGet(async (req) => {
  const q = new Params(req.url, ['lang', 'q', 'type', 'page', 'limit'])
  const lang = q.lang()
  const p = q.pagination()
  const res = await listEntities(lang, { q: q.text('q', { max: 200 }), type: q.oneOf('type', ENTITY_TYPES) }, p)
  return ok(
    res.items.map((o) => entitySummary(o, lang, SITE)),
    res.meta,
  )
})
