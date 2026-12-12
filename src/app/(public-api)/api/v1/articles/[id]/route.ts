import { SITE } from '@/lib/jsonld'
import { getArticleById } from '@/lib/public-api/data'
import { apiGet } from '@/lib/public-api/handler'
import { Params, parseId } from '@/lib/public-api/params'
import { notFound, ok } from '@/lib/public-api/respond'
import { articleDetail } from '@/lib/public-api/serialize'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

type Ctx = { params: Promise<{ id: string }> }

/** GET /api/v1/articles/{id}/ — bitta nashr qilingan material (asosiy fikrlar, tasdiqlangan faktlar, manbalar). */
export const GET = apiGet<Ctx>(async (req, { params }) => {
  const lang = new Params(req.url, ['lang']).lang()
  const key = parseId((await params).id, false) as { id: number }
  const a = await getArticleById(lang, key.id)
  if (!a) throw notFound('No published article with this id in this language.')
  return ok(articleDetail(a, lang, SITE), { markdown: 'GET markdown_url with header "Accept: text/markdown" for the full text as Markdown.' })
})
