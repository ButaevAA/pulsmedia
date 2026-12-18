import { editorialRoute, methodNotAllowed } from '@/lib/editorial-api/handler'

export const dynamic = 'force-dynamic'

/** GET /api/editorial/v1/ — kalitni tekshirish: servis hisobi, muhit va ruxsatlar (kalitning o‘zi qaytmaydi). */
export const GET = editorialRoute({ action: 'whoami' }, async (_req, { client }) => ({
  status: 200,
  body: {
    service_account: { id: client.serviceUser.id, name: client.serviceUser.name ?? client.name },
    key_id: client.keyId,
    key_name: client.name,
    environment: client.env,
    scopes: client.scopes,
    expires_at: client.expiresAt,
  },
}))

export const POST = methodNotAllowed('GET')
export const PUT = POST
export const PATCH = POST
export const DELETE = POST
