'use client'

import { useEffect, useSyncExternalStore } from 'react'

import type { Locale } from '@/lib/i18n'

/** Joriy sahifaning haqiqatan nashr qilingan tarjimalari (til tanlovi uchun). */
export type Alternates = Partial<Record<Locale, string>>

let current: Alternates | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function useAlternates(): Alternates | null {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => current,
    () => null,
  )
}

/** Material sahifasi: <PageAlternates value={{ uz: '/uz/...', ru: '/ru/...' }} /> */
export function PageAlternates({ value }: { value: Alternates }) {
  useEffect(() => {
    current = value
    emit()
    return () => {
      current = null
      emit()
    }
  }, [value])
  return null
}
