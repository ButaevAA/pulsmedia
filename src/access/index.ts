import type { Access, FieldAccess, Where } from 'payload'

type U = { id: number | string; role?: string } | null | undefined
const role = (u: unknown) => (u as U)?.role

export const isAdmin: Access = ({ req }) => role(req.user) === 'admin'
export const isEditorOrAdmin: Access = ({ req }) => ['admin', 'editor'].includes(role(req.user) ?? '')
export const isLoggedIn: Access = ({ req }) => !!req.user
export const editorFieldOnly: FieldAccess = ({ req }) => ['admin', 'editor'].includes(role(req.user) ?? '')
/** Faqat server hook’lari yozadigan maydon (masalan, “Nashrga tasdiqlagan”). */
export const hookOnlyField: FieldAccess = () => false
/** Faqat tizimga kirganlar o‘qiydigan maydon (ichki QA: public API’da ko‘rinmaydi). */
export const loggedInField: FieldAccess = ({ req }) => !!req.user

/** Ochiq o‘qish: faqat nashr qilinganlar; tizimga kirganlar draftlarni ham ko‘radi. */
export const publishedOrLoggedIn: Access = ({ req }) => (req.user ? true : { _status: { equals: 'published' } })

/** Muallif faqat o‘zi yaratgan materialni tahrirlaydi; muharrir va admin — hammasini. */
export const ownOrEditor: Access = ({ req }) => {
  const r = role(req.user)
  if (r === 'admin' || r === 'editor') return true
  if (r === 'author') return { createdBy: { equals: (req.user as U)!.id } }
  return false
}

/**
 * Material yaratish: har qanday kirgan foydalanuvchi, lekin muallif darhol nashr qila olmaydi.
 * (Payload nashr tugmasi va rejalashtirish ruxsatini `data: { _status: 'published' }` bilan tekshiradi.)
 */
export const articleCreate: Access = ({ req, data }) => {
  const r = role(req.user)
  if (!r) return false
  if (r === 'author' && (data as { _status?: string } | undefined)?._status === 'published') return false
  return true
}

/**
 * Material tahriri (PLAN.md 6 “Rollar”): muharrir va admin — hammasi, nashr va rejalashtirish ham;
 * muallif — faqat o‘zi yaratgan va hali “Draft” holatidagi material, nashr/rejalashtirishsiz.
 */
export const articleUpdate: Access = ({ req, data }) => {
  const r = role(req.user)
  if (r === 'admin' || r === 'editor') return true
  if (r !== 'author') return false
  if ((data as { _status?: string } | undefined)?._status === 'published') return false
  const own: Where[] = [{ createdBy: { equals: (req.user as U)!.id } }, { workflow: { equals: 'draft' } }]
  return { and: own }
}
