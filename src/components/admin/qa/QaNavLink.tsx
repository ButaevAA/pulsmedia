import type { ServerProps } from 'payload'

import { canSeeQa } from '../../../lib/qa/report'
import { QaNavLinkClient } from './QaNavLinkClient'

/** Faqat muharrir va admin uchun ko‘rinadi (rol serverda tekshiriladi). */
export function QaNavLink({ user }: ServerProps) {
  if (!canSeeQa(user)) return null
  return <QaNavLinkClient />
}
