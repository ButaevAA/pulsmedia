/**
 * Tahririy oqim qoidalari (PLAN.md 6, 7.3, 7.5): Draft → Tahrirda → Tasdiqlangan → Rejalashtirilgan / Nashr qilingan.
 * Sof funksiyalar: serverdagi access va hook’lar shu qoidalarni chaqiradi (unit testlar ham).
 */
export type Role = 'admin' | 'editor' | 'author'
export type Workflow = 'draft' | 'in_review' | 'approved'

/** Istisno (barcha tillarsiz nashr) sababi uchun eng kam uzunlik. */
export const EXCEPTION_REASON_MIN = 10

export const isEditorRole = (role: string | null | undefined): boolean => role === 'admin' || role === 'editor'

/** Muallif ruxsat etilgan holatlari: o‘z draftini tahrirlaydi va tahrirga yuboradi. */
const AUTHOR_TARGETS: Workflow[] = ['draft', 'in_review']

/**
 * Holat o‘zgarishiga ruxsat. null — ruxsat; matn — rad etish sababi.
 * Foydalanuvchisiz chaqiruv (seed, tizim) — ruxsat.
 */
export function workflowTransitionError(role: string | null | undefined, from: string | null | undefined, to: string | null | undefined): string | null {
  if (!role || !to || from === to) return null
  if (isEditorRole(role)) return null
  if (to === 'approved') return 'Muallif materialni tasdiqlay olmaydi: tasdiqni muharrir beradi.'
  if (!AUTHOR_TARGETS.includes(to as Workflow)) return 'Bu holatga o‘tkazishga ruxsat yo‘q.'
  if (from && !AUTHOR_TARGETS.includes(from as Workflow)) return 'Muallif tasdiqlangan materialni qaytara olmaydi.'
  return null
}

/** Nashr (qo‘lda yoki rejalashtirilgan) uchun rol va tasdiq sharti. */
export function publishError(role: string | null | undefined, workflow: string | null | undefined): string | null {
  if (role && !isEditorRole(role)) return 'Muallif nashr qila olmaydi: material muharrir tasdig‘iga yuboriladi.'
  if (workflow !== 'approved') return 'Tasdiqlanmagan holat: nashrdan oldin material “Tasdiqlangan” holatiga o‘tkazilishi kerak.'
  return null
}

type Exception = { enabled?: boolean | null; reason?: string | null } | null | undefined

/** Istisno faqat muharrir/admin tomonidan qo‘yiladi; o‘zgarmagan qiymat (autosave) xato emas. */
export function exceptionChangeError(role: string | null | undefined, next: Exception, prev: Exception): string | null {
  if (!role || isEditorRole(role)) return null
  const changed = !!next?.enabled !== !!prev?.enabled || (next?.enabled && (next?.reason ?? '') !== (prev?.reason ?? ''))
  return changed ? 'Istisnoni faqat muharrir yoki admin qo‘ya oladi.' : null
}

export const exceptionReasonOk = (reason: string | null | undefined) => (reason ?? '').trim().length >= EXCEPTION_REASON_MIN

/**
 * “Nashrga tasdiqlagan” maydoni: Tasdiqlangan holatga o‘tganda joriy foydalanuvchi yoziladi,
 * tasdiqdan chiqqanda (draft yoki tahrirga qaytsa) tozalanadi. undefined — o‘zgarmaydi.
 */
export function approvalStamp(from: string | null | undefined, to: string | null | undefined, userId: number | string | null | undefined, now = new Date()):
  | { approvedBy: number | string | null; approvedAt: string | null }
  | undefined {
  if (!to || from === to) return undefined
  if (to === 'approved') return userId == null ? undefined : { approvedBy: userId, approvedAt: now.toISOString() }
  if (from === 'approved') return { approvedBy: null, approvedAt: null }
  return undefined
}
