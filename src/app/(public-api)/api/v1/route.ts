import { SITE } from '@/lib/jsonld'
import { apiGet } from '@/lib/public-api/handler'
import { API_ENDPOINTS } from '@/lib/public-api/openapi'
import { Params } from '@/lib/public-api/params'
import { envLimit } from '@/lib/public-api/rate-limit'
import { ok } from '@/lib/public-api/respond'
import { href } from '@/lib/routes'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

/** GET /api/v1/ — API indeksi. */
export const GET = apiGet(async (req) => {
  const lang = new Params(req.url, ['lang']).lang()
  return ok({
    name: 'puls. Public Data API',
    version: '1',
    docs_url: SITE + href(lang, 'developers'),
    openapi_url: `${SITE}/api/v1/openapi.json`,
    rate_limit: { requests: envLimit(), window_seconds: 60 },
    endpoints: API_ENDPOINTS.map((e) => ({ path: e.path, summary: e.summary, url: SITE + e.path })),
  })
})
