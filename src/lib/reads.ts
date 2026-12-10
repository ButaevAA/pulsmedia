'use client'

import { useSyncExternalStore } from 'react'

/**
 * O‘qilgan tahrirlar (brauzerda, akkauntsiz; V26 state.readRevisions).
 * Kalit — material ID, qiymat — o‘qilgan paytdagi tahrir vaqti (ISO). “O‘qilmaganlar” shu bilan hisoblanadi.
 */
export const READS_STORAGE_KEY = 'puls:reads'
const EVENT = 'puls:reads-change'
const LIMIT = 500

export type Reads = Record<string, string>

function read(): Reads {
  try {
    const value = JSON.parse(localStorage.getItem(READS_STORAGE_KEY) || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Reads) : {}
  } catch {
    return {}
  }
}

let cache: { raw: string | null; value: Reads } = { raw: null, value: {} }
function snapshot(): Reads {
  const raw = localStorage.getItem(READS_STORAGE_KEY)
  if (raw !== cache.raw) cache = { raw, value: read() }
  return cache.value
}
const EMPTY: Reads = {}

function subscribe(cb: () => void) {
  window.addEventListener('storage', cb)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener('storage', cb)
    window.removeEventListener(EVENT, cb)
  }
}

export function useReads(): Reads {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY)
}

/** Bir nechta materialni o‘qilgan deb belgilaydi (eng so‘nggi LIMIT tasi saqlanadi). */
export function markRead(entries: Reads) {
  try {
    const next = { ...read(), ...entries }
    const keys = Object.keys(next)
    const trimmed = keys.length > LIMIT ? Object.fromEntries(keys.slice(-LIMIT).map((k) => [k, next[k]!])) : next
    localStorage.setItem(READS_STORAGE_KEY, JSON.stringify(trimmed))
    window.dispatchEvent(new Event(EVENT))
  } catch {
    // localStorage yopiq bo‘lsa (maxfiy rejim) — jim o‘tamiz.
  }
}

export const isUnread = (reads: Reads, id: string, rev: string) => !reads[id] || reads[id]! < rev
