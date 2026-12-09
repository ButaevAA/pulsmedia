import type { Access, FieldAccess } from 'payload'

type U = { id: number | string; role?: string } | null | undefined
const role = (u: unknown) => (u as U)?.role

export const isAdmin: Access = ({ req }) => role(req.user) === 'admin'
export const isEditorOrAdmin: Access = ({ req }) => ['admin', 'editor'].includes(role(req.user) ?? '')
export const isLoggedIn: Access = ({ req }) => !!req.user
export const editorFieldOnly: FieldAccess = ({ req }) => ['admin', 'editor'].includes(role(req.user) ?? '')

/** Ochiq o‘qish: faqat nashr qilinganlar; tizimga kirganlar draftlarni ham ko‘radi. */
export const publishedOrLoggedIn: Access = ({ req }) => (req.user ? true : { _status: { equals: 'published' } })

/** Muallif faqat o‘zi yaratgan materialni tahrirlaydi; muharrir va admin — hammasini. */
export const ownOrEditor: Access = ({ req }) => {
  const r = role(req.user)
  if (r === 'admin' || r === 'editor') return true
  if (r === 'author') return { createdBy: { equals: (req.user as U)!.id } }
  return false
}
