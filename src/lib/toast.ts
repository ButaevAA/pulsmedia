'use client'

let timer: ReturnType<typeof setTimeout> | undefined

/** V26 notice(): #v5-toast ichida 4,5 soniya xabar. */
export function notify(text: string) {
  const el = document.getElementById('v5-toast')
  if (!el) return
  el.textContent = text
  el.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => {
    el.hidden = true
  }, 4500)
}
