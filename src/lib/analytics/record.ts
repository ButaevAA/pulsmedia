import { sql } from '@payloadcms/db-postgres'

import { rowKey, tashkentDay, type CountRow, type Metric } from './metrics'

/**
 * Kunlik agregat hisoblagichlar (analytics_daily). Yozuv — bitta SQL upsert:
 * INSERT … ON CONFLICT (day, metric, dim1, dim2, dim3) DO UPDATE SET count = count + EXCLUDED.count.
 * recordCount() hech qachon xato tashlamaydi va javobni kutmaydi: oshirishlar xotirada yig‘iladi va
 * har FLUSH_MS (standart 10 s) yoki 200 oshirishda bitta so‘rov bilan yoziladi.
 * PULS_ANALYTICS_DISABLED=1 bo‘lsa — hech narsa qilmaydi.
 */

const FLUSH_EVERY = 200
const MAX_DIM = 100

export { ANALYTICS_TZ, rowKey, tashkentDay, type CountRow } from './metrics'

const clean = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, MAX_DIM) : '')

export function analyticsDisabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.PULS_ANALYTICS_DISABLED === '1' || env.NEXT_PHASE === 'phase-production-build'
}

/** Qatorlarni bitta so‘rov bilan upsert qiladi (kalitlar takrorlanmasligi kerak). Xatoni chaqiruvchiga tashlaydi. */
export async function upsertCounts(rows: CountRow[]): Promise<void> {
  if (!rows.length) return
  // Kechiktirilgan import: modul testlarda bazasiz ochiladi.
  const [{ default: config }, { getPayload }] = await Promise.all([import('@payload-config'), import('payload')])
  const payload = await getPayload({ config })
  const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<unknown> } }).drizzle
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500)
    const values = sql.join(
      chunk.map((r) => sql`(${r.day}, ${r.metric}, ${r.dim1}, ${r.dim2}, ${r.dim3}, ${r.count}, now(), now())`),
      sql`, `,
    )
    await db.execute(sql`
      INSERT INTO "analytics_daily" ("day", "metric", "dim1", "dim2", "dim3", "count", "updated_at", "created_at")
      VALUES ${values}
      ON CONFLICT ("day", "metric", "dim1", "dim2", "dim3")
      DO UPDATE SET "count" = "analytics_daily"."count" + EXCLUDED."count", "updated_at" = now()`)
  }
}

type State = { buf: Map<string, CountRow>; pending: number; timer: ReturnType<typeof setTimeout> | null; warned: boolean; hooked: boolean }
const g = globalThis as typeof globalThis & { __pulsAnalytics?: State }
const state: State = (g.__pulsAnalytics ??= { buf: new Map(), pending: 0, timer: null, warned: false, hooked: false })

function flushMs(): number {
  const n = Number(process.env.PULS_ANALYTICS_FLUSH_MS)
  return Number.isFinite(n) && n >= 100 ? n : 10_000
}

/** Bufferni yozadi. Hech qachon xato tashlamaydi (birinchi xato bir marta logga yoziladi). */
export async function flushCounts(): Promise<void> {
  if (state.timer) clearTimeout(state.timer)
  state.timer = null
  if (!state.buf.size) return
  const rows = [...state.buf.values()]
  state.buf.clear()
  state.pending = 0
  try {
    await upsertCounts(rows)
  } catch (e) {
    if (!state.warned) {
      state.warned = true
      console.warn('[analytics] hisoblagichlarni yozib bo‘lmadi:', (e as Error)?.message ?? e)
    }
  }
}

/** Fire-and-forget: hisoblagichni oshiradi (bugungi Toshkent sanasi bilan). */
export function recordCount(metric: Metric, dims: [string?, string?, string?] = [], n = 1): void {
  try {
    if (analyticsDisabled() || !(n > 0)) return
    const row: CountRow = { day: tashkentDay(), metric, dim1: clean(dims[0]), dim2: clean(dims[1]), dim3: clean(dims[2]), count: 0 }
    const k = rowKey(row)
    const cur = state.buf.get(k) ?? row
    cur.count += Math.floor(n)
    state.buf.set(k, cur)
    state.pending += 1
    if (!state.hooked) {
      state.hooked = true
      process.once('beforeExit', () => void flushCounts())
    }
    if (state.pending >= FLUSH_EVERY) void flushCounts()
    else if (!state.timer) {
      state.timer = setTimeout(() => void flushCounts(), flushMs())
      state.timer.unref?.()
    }
  } catch {
    // hisoblagich hech qachon javobni buzmaydi
  }
}
