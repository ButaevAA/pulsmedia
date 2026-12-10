'use client'

import { useSyncExternalStore } from 'react'

/** Kuzatilayotgan mavzu/tashkilot/mualliflar (brauzerda, akkauntsiz; PLAN.md 4). Yozuv: "topic:12". */
export const FOLLOWS_STORAGE_KEY = 'puls:follows'
const EVENT = 'puls:follows-change'

function read(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(FOLLOWS_STORAGE_KEY) || '[]')
    return Array.isArray(list) ? list.map(String) : []
  } catch {
    return []
  }
}

let cache: { raw: string | null; list: string[] } = { raw: null, list: [] }
function snapshot(): string[] {
  const raw = localStorage.getItem(FOLLOWS_STORAGE_KEY)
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

export function useFollows(): string[] {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY)
}

/** Kuzatish/bekor qilish; yangi holatni qaytaradi (true — kuzatilmoqda). */
export function toggleFollow(key: string): boolean {
  const list = read()
  const on = list.includes(key)
  localStorage.setItem(FOLLOWS_STORAGE_KEY, JSON.stringify(on ? list.filter((x) => x !== key) : [...list, key]))
  window.dispatchEvent(new Event(EVENT))
  return !on
}
