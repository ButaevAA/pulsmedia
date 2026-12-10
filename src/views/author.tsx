import type { Metadata } from 'next'

import type { Locale } from '@/lib/i18n'

import type { SlugViewProps } from './types'

/** Muallif sahifasi (V26 #/author/:id). Hali qurilmagan: null → 404. */
export async function metadata(_locale: Locale, _slug: string): Promise<Metadata | null> {
  return null
}

export async function View(_props: SlugViewProps) {
  return null
}
