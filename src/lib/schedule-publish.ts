import type { PayloadRequest, SanitizedConfig, TaskConfig } from 'payload'

import { writeAudit } from './audit'

type Input = {
  type?: 'publish' | 'unpublish'
  locale?: string
  doc?: { relationTo: string; value: string | number }
  global?: string
  user?: { relationTo: string; value: string | number } | string | number | null
}

/**
 * Payload’ning o‘rnatilgan `schedulePublish` vazifasini (3.94.2, payload/dist/versions/schedule/job.js) kengaytiradi:
 * - nashr shu foydalanuvchi nomidan `payload.update` orqali o‘tadi, ya’ni rol, tasdiq va nashrga tayyorlik hook’lari
 *   rejalashtirilgan vaqtda ham tekshiriladi (PLAN.md 7.5);
 *   shu jumladan SEO/GEO Quality Gate (PLAN.md 12.2 qaror 1): ball rejalashtirilgan vaqtda qayta hisoblanadi, 9 dan past
 *   (tahrirchi bahosisiz) yoki critical blocker bo‘lsa nashr rad etiladi va `seo-geo-audits`ga “scheduled / blocked” yoziladi;
 * - hook’lar uchun `context.scheduledPublish` (audit “rejalashtirilgan” deb yozadi);
 * - nashr rad etilsa, material nashr qilinmaydi, vazifa xato bilan tugaydi (qayta urinilmaydi) va sabab
 *   audit jurnaliga (`schedule_failed`) yoziladi.
 */
export function patchSchedulePublish(config: SanitizedConfig): SanitizedConfig {
  const task = config.jobs?.tasks?.find((t) => t.slug === 'schedulePublish') as TaskConfig | undefined
  if (!task) return config
  task.retries = 0
  task.handler = (async ({ input, job, req }: { input: Input; job: { id: number | string }; req: PayloadRequest }) => {
    const payload = req.payload
    const _status = input?.type === 'publish' || !input?.type ? 'published' : 'draft'
    let user: Record<string, unknown> | null = null
    if (input.user != null) {
      if (typeof input.user !== 'object') throw new Error('Rejalashtirilgan nashr foydalanuvchisi aniqlanmadi: admin paneldan qayta rejalashtiring.')
      user = (await payload.findByID({ id: input.user.value, collection: input.user.relationTo as 'users', depth: 0 })) as unknown as Record<string, unknown>
      user.collection = input.user.relationTo
    }
    let publishSpecificLocale: string | undefined
    if (input?.type === 'publish' && input.locale && payload.config.localization) {
      if (payload.config.localization.locales.some(({ code }: { code: string }) => code === input.locale)) publishSpecificLocale = input.locale
    }
    const context = { scheduledPublish: true, jobId: job?.id ?? null }
    if (input.doc) {
      const idType = payload.collections[input.doc.relationTo as 'articles']?.customIDType ?? payload.db?.defaultIDType ?? 'text'
      const id = idType === 'number' ? Number(input.doc.value) : input.doc.value
      try {
        await payload.update({
          id,
          collection: input.doc.relationTo as 'articles',
          data: { _status },
          depth: 0,
          overrideAccess: user === null,
          publishSpecificLocale,
          user,
          context,
        } as never)
      } catch (err) {
        const reason = (err as Error).message
        if (input.doc.relationTo === 'articles') {
          // Mustaqil yozuv: nashr tranzaksiyasi bekor qilingan, audit esa qolishi kerak.
          await writeAudit({ payload }, {
            action: 'schedule_failed',
            summary: `Rejalashtirilgan ${_status === 'published' ? 'nashr' : 'nashrdan olish'} bajarilmadi: #${id}`,
            user: (user?.id as number | undefined) ?? null,
            article: id,
            reason,
            details: { jobId: job?.id ?? null, type: input.type ?? 'publish', locale: input.locale ?? null },
          }).catch((e) => payload.logger.error({ err: e, msg: 'audit-log: schedule_failed yozilmadi' }))
        }
        throw err
      }
    }
    if (input.global) {
      await payload.updateGlobal({ slug: input.global, data: { _status }, depth: 0, overrideAccess: user === null, publishSpecificLocale, user, context } as never)
    }
    return { output: {} }
  }) as unknown as TaskConfig['handler']
  return config
}
