import { createArticle } from '@/lib/editorial-api/articles'
import { validationError } from '@/lib/editorial-api/errors'
import { editorialRoute, methodNotAllowed, readJson } from '@/lib/editorial-api/handler'
import { claimIdempotency, finishIdempotency, readIdempotencyKey, requestHash } from '@/lib/editorial-api/idempotency'
import { parseArticleInput } from '@/lib/editorial-api/validate'

export const dynamic = 'force-dynamic'

/**
 * POST /api/editorial/v1/articles — uch tilga bog‘langan qoralama (FR-02). Ruxsat: articles:draft:write.
 * Hech qachon nashr qilmaydi. Idempotency-Key majburiy: bir xil kalit + bir xil tana → avvalgi javob.
 */
export const POST = editorialRoute({ action: 'article.create', scope: 'articles:draft:write' }, async (req, ctx) => {
  const idemKey = readIdempotencyKey(req.headers, true)!
  const raw = await readJson(req)
  const { value, errors } = parseArticleInput(raw, 'create')
  if (errors.length) throw validationError(errors)
  const owner = `svc:${ctx.client.serviceUser.id}`
  const idem = await claimIdempotency(ctx.payload, owner, idemKey, 'article.create', requestHash('article.create', value), ctx.cfg.idempotencyTtlHours)
  if ('replay' in idem) return { status: idem.replay.status, body: idem.replay.body, replay: true, articleId: (idem.replay.body as { id?: number })?.id }
  let result: { status: number; body: unknown } | null = null
  try {
    const body = await createArticle(ctx, value)
    result = { status: 201, body }
    return { ...result, articleId: body.id, headers: { Location: `/api/editorial/v1/articles/${body.id}` } }
  } finally {
    await finishIdempotency(ctx.payload, idem.claim.id, result)
  }
})

export const GET = methodNotAllowed('POST')
export const PUT = GET
export const PATCH = GET
export const DELETE = GET
