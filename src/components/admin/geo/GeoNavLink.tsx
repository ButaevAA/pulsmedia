import type { ServerProps } from 'payload'

import { canSeeQa } from '../../../lib/qa/report'
import { GeoNavLinkClient } from './GeoNavLinkClient'

/** Faqat muharrir va admin uchun ko‘rinadi (rol serverda tekshiriladi). */
export function GeoNavLink({ user }: ServerProps) {
  if (!canSeeQa(user)) return null
  return <GeoNavLinkClient />
}
