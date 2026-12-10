'use client'

import { useSyncExternalStore } from 'react'

/** Saqlangan materiallar (brauzerda, akkauntsiz; PLAN.md 4). Kalit — material ID. */
export const SAVED_STORAGE_KEY = 'puls:saved'
const EVENT = 'puls:saved-change'

function read(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY) || '[]')
    return Array.isArray(list) ? list.map(String) : []
  } catch {
    return []
  }
}

let cache: { raw: string | null; list: string[] } = { raw: null, list: [] }
function snapshot(): string[] {
  const raw = localStorage.getItem(SAVED_STORAGE_KEY)
  if (raw !== cache.raw) cache = { raw, list: read() }
  return cache.list
}
const EMPTY: string[] = []

function subscribe(cb: () => void) {
  window.addEventListener('storage', cb)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener('storage', cb)
    window.removeEventListener(EVENT, cb)
  }
}

export function useSaved(): string[] {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY)
}

/** Saqlash/olib tashlash; yangi holatni qaytaradi (true — saqlandi). */
export function toggleSaved(id: string): boolean {
  const list = read()
  const on = list.includes(id)
  const next = on ? list.filter((x) => x !== id) : [id, ...list]
  localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next))
  window.dispatchEvent(new Event(EVENT))
  return !on
}
