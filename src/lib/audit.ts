import type { Payload, PayloadRequest } from 'payload'

import { isolatedReq } from './isolated-req'

export type AuditAction = 'approve' | 'publish' | 'publish_exception' | 'unpublish' | 'slug_change' | 'schedule_failed' | 'role_change'

export type AuditEntry = {
  action: AuditAction
  summary: string
  user?: number | string | null
  article?: number | string | null
  targetUser?: number | string | null
  reason?: string | null
  localesPublished?: string[]
  localesMissing?: string[]
  fromUrl?: string | null
  toUrl?: string | null
  details?: Record<string, unknown>
}

/**
 * Audit yozuvi. `req` berilsa — asosiy amal bilan bitta tranzaksiyada (amal bekor bo‘lsa, yozuv ham yo‘q).
 * `req`siz (`payload` bilan) — mustaqil yozuv (masalan, bajarilmagan rejalashtirilgan nashr).
 */
export async function writeAudit(target: { req: PayloadRequest } | { payload: Payload }, entry: AuditEntry): Promise<void> {
  const data = { ...entry, summary: entry.summary.slice(0, 250) }
  if ('req' in target) {
    await target.req.payload.create({ collection: 'audit-log', data: data as never, depth: 0, overrideAccess: true, req: isolatedReq(target.req) })
  } else {
    await target.payload.create({ collection: 'audit-log', data: data as never, depth: 0, overrideAccess: true })
  }
}
