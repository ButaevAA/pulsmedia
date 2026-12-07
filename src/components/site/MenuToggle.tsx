'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { Icon } from '@/components/Icon'

/** V26 dagi data-action="menu": #v5-nav ga .is-open qo‘shadi/olib tashlaydi. */
export function MenuToggle({ openLabel, closeLabel }: { openLabel: string; closeLabel: string }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  // Sahifa almashganda menyu yopiladi (V26: hashchange).
  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    document.getElementById('v5-nav')?.classList.toggle('is-open', open)
  }, [open])

  return (
    <button
      type="button"
      id="v5-menu-toggle"
      className="v5-iconbutton v5-mobile-toggle"
      aria-label={open ? closeLabel : openLabel}
      aria-expanded={open}
      aria-controls="v5-nav"
      data-action="menu"
      onClick={() => setOpen((v) => !v)}
    >
      <Icon name="menu" />
    </button>
  )
}
