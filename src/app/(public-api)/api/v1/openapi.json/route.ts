import { SITE } from '@/lib/jsonld'
import { apiGet } from '@/lib/public-api/handler'
import { openApiDocument } from '@/lib/public-api/openapi'
import { Params } from '@/lib/public-api/params'
import { BASE_HEADERS, CACHE_OK } from '@/lib/public-api/respond'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

/** GET /api/v1/openapi.json — OpenAPI 3.1 (o‘rovsiz, to‘g‘ridan-to‘g‘ri hujjat). */
export const GET = apiGet(async (req) => {
  new Params(req.url, [])
  return new Response(JSON.stringify(openApiDocument(SITE)), { headers: { ...BASE_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': CACHE_OK } })
})
