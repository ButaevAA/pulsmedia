'use client'

import { useEffect } from 'react'

import { startVisit } from '@/lib/visits'

/** Har sahifa yuklanishida tashrif vaqtini yozadi (Mening Puls’im: “Oxirgi tashrifdan beri”). */
export function VisitStamp() {
  useEffect(() => {
    startVisit()
  }, [])
  return null
}
