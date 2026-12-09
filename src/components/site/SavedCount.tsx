'use client'

import { useSaved } from '@/lib/saved'

export { SAVED_STORAGE_KEY } from '@/lib/saved'

/** Saqlangan materiallar soni (brauzerda, akkauntsiz). */
export function SavedCount() {
  return <span data-saved-count="">{useSaved().length}</span>
}
