import { SITE } from '@/lib/jsonld'
import { SECTION_KEYS } from '@/lib/public-api/constants'
import { listArticles } from '@/lib/public-api/data'
import { apiGet } from '@/lib/public-api/handler'
import { pageMeta, Params } from '@/lib/public-api/params'
import { ok } from '@/lib/public-api/respond'
import { articleSummary } from '@/lib/public-api/serialize'

export const dynamic = 'force-dynamic'

export { DELETE, OPTIONS, PATCH, POST, PUT } from '@/lib/public-api/respond'

/** GET /api/v1/articles/ — shu tilda nashr qilingan materiallar, eng yangisi birinchi. */
export const GET = apiGet(async (req) => {
  const q = new Params(req.url, ['lang', 'section', 'topic', 'entity', 'from', 'to', 'page', 'limit'])
  const lang = q.lang()
  const p = q.pagination()
  const { from, to } = q.dateRange()
  const res = await listArticles(lang, { section: q.oneOf('section', SECTION_KEYS), topic: q.slug('topic'), entity: q.slug('entity'), from, to }, p)
  return ok(
    res.docs.map((a) => articleSummary(a, lang, SITE)),
    pageMeta(p, res.total),
  )
})
