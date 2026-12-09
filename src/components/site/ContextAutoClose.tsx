'use client'

import { useLayoutEffect } from 'react'

/**
 * Kontekst paneli ≤920px da yopiq (V26). SSR sahifalarda buni inline skript qiladi;
 * brauzerda chizilgan sahifalarda (masalan, 404) skript ishlamaydi, shuning uchun bu yerda ham.
 */
export function ContextAutoClose() {
  useLayoutEffect(() => {
    const d = document.getElementById('p7-context') as HTMLDetailsElement | null
    if (d && matchMedia('(max-width:920px)').matches) d.open = false
  }, [])
  return null
}
