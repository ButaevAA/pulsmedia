import { payloadClient } from '@/lib/articles'

/**
 * Sog‘liq tekshiruvi: GET /healthz/ (Docker HEALTHCHECK, Caddy, monitoring).
 * 200 {ok:true, db:"up", version} yoki baza ishlamasa 503 {ok:false, db:"down", version}.
 * Hech qanday maxfiy ma’lumot (URL, xato matni) qaytarilmaydi. proxy.ts bu manzilga tegmaydi.
 */
export const dynamic = 'force-dynamic'

const DB_TIMEOUT_MS = 2000

async function pingDb(): Promise<boolean> {
  const check = (async () => {
    const payload = await payloadClient()
    const pool = (payload.db as unknown as { pool?: { query: (sql: string) => Promise<unknown> } }).pool
    if (!pool) return false
    await pool.query('SELECT 1')
    return true
  })()
  const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), DB_TIMEOUT_MS).unref?.())
  try {
    return await Promise.race([check, timeout])
  } catch {
    return false
  }
}

export async function GET() {
  const db = await pingDb()
  const version = process.env.GIT_SHA || null
  return Response.json(
    { ok: db, db: db ? 'up' : 'down', version },
    { status: db ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  )
}
