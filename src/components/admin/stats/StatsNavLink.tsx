import type { ServerProps } from 'payload'

import { canSeeQa } from '../../../lib/qa/report'
import { StatsNavLinkClient } from './StatsNavLinkClient'

/** Faqat muharrir va admin uchun ko‘rinadi (rol serverda tekshiriladi). */
export function StatsNavLink({ user }: ServerProps) {
  if (!canSeeQa(user)) return null
  return <StatsNavLinkClient />
}
