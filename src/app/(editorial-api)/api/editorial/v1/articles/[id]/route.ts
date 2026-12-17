import { getArticle, patchArticle } from '@/lib/editorial-api/articles'
import { validationError } from '@/lib/editorial-api/errors'
import { editorialRoute, methodNotAllowed, readJson } from '@/lib/editorial-api/handler'
import { claimIdempotency, finishIdempotency, readIdempotencyKey, requestHash } from '@/lib/editorial-api/idempotency'
import { parseArticleInput } from '@/lib/editorial-api/validate'

export const dynamic = 'force-dynamic'

/** GET /api/editorial/v1/articles/{id}[?check_pages=1] — holat, maydonlar, URL’lar. Ruxsat: articles:read. */
export const GET = editorialRoute<{ id: string }>({ action: 'article.read', scope: 'articles:read' }, async (req, ctx) => {
  const check = new URL(req.url).searchParams.get('check_pages') === '1'
  const body = await getArticle(ctx, ctx.params.id, check)
  return { status: 200, body, articleId: body.id }
})

/** PATCH /api/editorial/v1/articles/{id} — faqat hali nashr qilinmagan qoralama. Ruxsat: articles:draft:write. */
export const PATCH = editorialRoute<{ id: string }>({ action: 'article.update', scope: 'articles:draft:write' }, async (req, ctx) => {
  const idemKey = readIdempotencyKey(req.headers, false)
  const raw = await readJson(req)
  const { value, errors } = parseArticleInput(raw, 'patch')
  if (errors.length) throw validationError(errors)
  const owner = `svc:${ctx.client.serviceUser.id}`
  const op = `article.update:${ctx.params.id}`
  const idem = idemKey ? await claimIdempotency(ctx.payload, owner, idemKey, op, requestHash(op, value), ctx.cfg.idempotencyTtlHours) : null
  if (idem && 'replay' in idem) return { status: idem.replay.status, body: idem.replay.body, replay: true, articleId: Number(ctx.params.id) }
  let result: { status: number; body: unknown } | null = null
  try {
    const body = await patchArticle(ctx, ctx.params.id, value)
    result = { status: 200, body }
    return { ...result, articleId: body.id }
  } finally {
    if (idem) await finishIdempotency(ctx.payload, idem.claim.id, result)
  }
})

// O‘chirish va to‘liq almashtirish API orqali yo‘q (SEC-01).
export const DELETE = methodNotAllowed('GET, PATCH')
export const PUT = DELETE
export const POST = DELETE
