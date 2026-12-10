import type { Metadata } from 'next'

import type { Locale } from '@/lib/i18n'

import type { SlugViewProps } from './types'

/** Mavzu dossyesi (V26 #/topic/:id). Hali qurilmagan: null → 404. */
export async function metadata(_locale: Locale, _slug: string): Promise<Metadata | null> {
  return null
}

export async function View(_props: SlugViewProps) {
  return null
}
