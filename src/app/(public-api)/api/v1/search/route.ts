import { SITE } from '@/lib/jsonld'
import { SEARCH_TYPES } from '@/lib/public-api/constants'
import { search } from '@/lib/public-api/data'
import { apiGet } from '@/lib/public-api/handler'
import { paginate, Params } from '@/lib/public-api/params'
import { ok } from '@/lib/public-api/respond'
import { searchResultOut } from '@/lib/public-api/serialize'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

/** GET /api/v1/search/ — sayt qidiruvi (q: 2–200 belgi). */
export const GET = apiGet(async (req) => {
  const q = new Params(req.url, ['lang', 'q', 'type', 'page', 'limit'])
  const lang = q.lang()
  const text = q.text('q', { min: 2, max: 200, required: true })!
  const type = q.oneOf('type', SEARCH_TYPES)
  const p = q.pagination()
  const res = paginate(await search(lang, text, type), p)
  return ok(
    res.items.map((x) => searchResultOut(x, SITE)),
    res.meta,
  )
})
