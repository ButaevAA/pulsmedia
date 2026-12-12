'use client'

import { useEffect } from 'react'

/**
 * V26 #/document/:id/:section → bo‘lim `v6-doc-selected` bilan ajratiladi.
 * Saytda: /{til}/hujjat/{slug}/#doc-section-{kalit} (materiallardagi dalil havolalari shu manzilga olib keladi).
 */
export function DocSectionTarget() {
  useEffect(() => {
    const apply = () => {
      const id = decodeURIComponent(window.location.hash.slice(1))
      document.querySelectorAll('.v6-doc-section').forEach((el) => el.classList.toggle('v6-doc-selected', !!id && el.id === id))
    }
    apply()
    window.addEventListener('hashchange', apply)
    return () => window.removeEventListener('hashchange', apply)
  }, [])
  return null
}
