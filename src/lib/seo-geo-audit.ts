import type { Payload, PayloadRequest } from 'payload'

import { isolatedReq } from './isolated-req'
import type { EditorReview, GateDecision } from './quality-gate'
import type { Scores } from './seo-geo-score'

export type SeoGeoAuditInput = {
  article: number | string | null
  title: string
  decisions: GateDecision[]
  scores: Scores
  reviews: Partial<Record<string, EditorReview | null | undefined>>
  user: number | string | null
  scheduled: boolean
  /** Til bo‘yicha qaror bo‘lmasa (masalan, hech bir til tayyor emas) — umumiy sabablar. */
  fallbackReasons?: string[]
}

const RESULT_LABEL = { pass: 'o‘tdi', blocked: 'bloklandi', override: 'tahrirchi bahosi bilan o‘tdi' } as const

/**
 * `seo-geo-audits` yozuvlari (har til uchun bittadan). `req` berilsa — nashr bilan bitta tranzaksiyada;
 * `payload` bilan — mustaqil (bloklangan urinish: nashr tranzaksiyasi bekor bo‘ladi, yozuv qolishi kerak).
 */
export async function writeSeoGeoAudits(target: { req: PayloadRequest } | { payload: Payload }, input: SeoGeoAuditInput): Promise<void> {
  const rows = input.decisions.length
    ? input.decisions.map((d) => ({
        locale: d.locale,
        result: d.result,
        autoSeo: d.autoSeo,
        autoGeo: d.autoGeo,
        editorSeo: d.editorSeo,
        editorGeo: d.editorGeo,
        editorNotes: input.reviews[d.locale]?.notes ?? null,
        reasons: d.reasons,
        tasks: input.scores[d.locale]?.tasks ?? [],
      }))
    : [{ locale: null, result: 'blocked' as const, autoSeo: null, autoGeo: null, editorSeo: null, editorGeo: null, editorNotes: null, reasons: input.fallbackReasons ?? [], tasks: [] }]
  for (const r of rows) {
    const data = {
      ...r,
      summary: `${input.scheduled ? 'Rejalashtirilgan nashr' : 'Nashr'} ${r.locale ? `[${r.locale.toUpperCase()}] ` : ''}${RESULT_LABEL[r.result]}: ${input.title}`.slice(0, 250),
      article: input.article,
      trigger: input.scheduled ? 'scheduled' : 'manual',
      user: input.user,
    }
    if ('req' in target) {
      await target.req.payload.create({ collection: 'seo-geo-audits', data: data as never, depth: 0, overrideAccess: true, req: isolatedReq(target.req) })
    } else {
      await target.payload.create({ collection: 'seo-geo-audits', data: data as never, depth: 0, overrideAccess: true })
    }
  }
}
