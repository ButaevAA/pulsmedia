'use client'

import { useEffect } from 'react'

import { markRead } from '@/lib/reads'

/** Maqola ochilganda shu tahrir o‘qilgan deb belgilanadi (Mening Puls’im: “O‘qilmaganlar”). */
export function ReadMark({ id, rev }: { id: string; rev: string }) {
  useEffect(() => {
    markRead({ [id]: rev })
  }, [id, rev])
  return null
}
