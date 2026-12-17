import { publishArticle } from '@/lib/editorial-api/articles'
import { editorialRoute, methodNotAllowed } from '@/lib/editorial-api/handler'
import { claimIdempotency, finishIdempotency, readIdempotencyKey, requestHash } from '@/lib/editorial-api/idempotency'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

/**
 * POST /api/editorial/v1/articles/{id}/publish — nashr tekshiruvlari va uch tilni birga e’lon qilish. Ruxsat: articles:publish.
 * 200 — sahifalar ochilishi tekshirildi; 202 — bazada nashr qilindi, sahifalar hali tayyor emas (status_url bilan tekshiring).
 */
export const POST = editorialRoute<{ id: string }>({ action: 'article.publish', scope: 'articles:publish' }, async (req, ctx) => {
  const idemKey = readIdempotencyKey(req.headers, true)!
  const owner = `svc:${ctx.client.serviceUser.id}`
  const op = `article.publish:${ctx.params.id}`
  const idem = await claimIdempotency(ctx.payload, owner, idemKey, op, requestHash(op, {}), ctx.cfg.idempotencyTtlHours)
  if ('replay' in idem) return { status: idem.replay.status, body: idem.replay.body, replay: true, articleId: Number(ctx.params.id) }
  let result: { status: number; body: unknown } | null = null
  try {
    const r = await publishArticle(ctx, ctx.params.id)
    // 202 (sahifa hali tayyor emas) saqlanmaydi: qayta urinish holatni yangidan beradi (409 already_published + URL’lar).
    result = r.status === 200 ? { status: r.status, body: r.body } : null
    return r
  } finally {
    await finishIdempotency(ctx.payload, idem.claim.id, result)
  }
})

export const GET = methodNotAllowed('POST')
export const PUT = GET
export const PATCH = GET
export const DELETE = GET
