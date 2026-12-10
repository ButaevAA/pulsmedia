'use client'

import { useSyncExternalStore } from 'react'

/**
 * Oxirgi tashrif vaqti (brauzerda; V26 state.lastVisit). Sayt har ochilganda (to‘liq yuklanish) yangilanadi;
 * “avvalgi tashrif” — shu yuklanishdan oldingi qiymat.
 */
export const VISIT_STORAGE_KEY = 'puls:last-visit'

let prior: string | null | undefined

/** Shu yuklanish uchun bir marta: avvalgi qiymatni eslab qoladi va hozirgi vaqtni yozadi. */
export function startVisit(): string | null {
  if (prior === undefined) {
    try {
      prior = localStorage.getItem(VISIT_STORAGE_KEY)
      localStorage.setItem(VISIT_STORAGE_KEY, new Date().toISOString())
    } catch {
      prior = null
    }
  }
  return prior
}

const noop = () => () => {}

/** undefined — hali ma’lum emas (server), null — birinchi tashrif, aks holda ISO vaqt. */
export function usePriorVisit(): string | null | undefined {
  return useSyncExternalStore(noop, startVisit, () => undefined)
}
