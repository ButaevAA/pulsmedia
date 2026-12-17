import { EditorialError } from '@/lib/editorial-api/errors'
import { editorialRoute, methodNotAllowed } from '@/lib/editorial-api/handler'
import { readMedia, serializeMedia } from '@/lib/editorial-api/media'

export const dynamic = 'force-dynamic'

/** GET /api/editorial/v1/media/{id} — surat yozuvini tekshirish. Ruxsat: media:write yoki articles:read. */
export const GET = editorialRoute<{ id: string }>({ action: 'media.read', scope: ['media:write', 'articles:read'] }, async (_req, ctx) => {
  const id = Number(ctx.params.id)
  const doc = Number.isInteger(id) && id > 0 ? await readMedia(ctx.payload, id) : null
  if (!doc) throw new EditorialError(404, 'not_found', 'Media not found.')
  return { status: 200, body: serializeMedia(doc), mediaId: id }
})

export const POST = methodNotAllowed('GET')
export const PUT = POST
export const PATCH = POST
export const DELETE = POST
