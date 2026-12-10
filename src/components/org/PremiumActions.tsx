'use client'

import { useSyncExternalStore } from 'react'

import { notify } from '@/lib/toast'

/** Premium paketiga qiziqish faqat shu brauzerda saqlanadi (akkaunt va to‘lov yo‘q). */
const KEY = 'puls:premium-interest'
const EVENT = 'puls:premium-interest-change'

function subscribe(cb: () => void) {
  window.addEventListener('storage', cb)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener('storage', cb)
    window.removeEventListener(EVENT, cb)
  }
}
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

/** V26 “Kirishni yoqish” (demo kirish) o‘rnida: kirish hali yo‘qligini ochiq aytadi. */
export function PremiumSoonButton({ label, toast }: { label: string; toast: string }) {
  return (
    <button type="button" className="v5-btn" data-action="premium-soon" onClick={() => notify(toast)}>
      {label}
    </button>
  )
}

/** V26 data-action="interest": tanlangan paket shu brauzerda qayd etiladi va bu ochiq aytiladi. */
export function InterestButton({ plan, primary, label, savedLabel, toast }: { plan: string; primary: boolean; label: string; savedLabel: string; toast: string }) {
  const current = useSyncExternalStore(subscribe, read, () => '')
  const on = current === plan
  return (
    <button
      type="button"
      className={primary ? 'v5-btn v5-btn-primary' : 'v5-btn'}
      data-action="interest"
      data-id={plan}
      aria-pressed={on}
      onClick={() => {
        try {
          localStorage.setItem(KEY, plan)
        } catch {
          // Saqlab bo‘lmasa ham xabar ko‘rsatiladi.
        }
        window.dispatchEvent(new Event(EVENT))
        notify(toast)
      }}
    >
      {on ? savedLabel : label}
    </button>
  )
}
