import type { Metadata } from 'next'

import type { Locale } from '@/lib/i18n'

import type { ViewProps } from './types'

/** Dayjest arxivi (V26 #/digest-archive). Hali qurilmagan: null → 404. */
export async function metadata(_locale: Locale): Promise<Metadata | null> {
  return null
}

export async function View(_props: ViewProps) {
  return null
}
