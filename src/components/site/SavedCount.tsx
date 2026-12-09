'use client'

import { useEffect, useState } from 'react'

export const SAVED_STORAGE_KEY = 'puls:saved'

/** Saqlangan materiallar soni (brauzerda, akkauntsiz). To‘liq funksiya 5-bosqichda. */
export function SavedCount() {
  const [count, setCount] = useState(0)
  useEffect(() => {
    const read = () => {
      try {
        const list = JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY) || '[]')
        setCount(Array.isArray(list) ? list.length : 0)
      } catch {
        setCount(0)
      }
    }
    read()
    window.addEventListener('storage', read)
    window.addEventListener('puls:saved-change', read)
    return () => {
      window.removeEventListener('storage', read)
      window.removeEventListener('puls:saved-change', read)
    }
  }, [])
  return <span data-saved-count="">{count}</span>
}
