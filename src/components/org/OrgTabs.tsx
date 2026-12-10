'use client'

import { useEffect, useState, type ReactNode } from 'react'

export type OrgTab = { key: string; label: string; panel: ReactNode }

/**
 * V26 bank(): “Sharh / Yangiliklar / …” yorliqlari. V26 da har biri alohida hash-marshrut (#/bank/:id/:tab);
 * bu yerda sahifa ISR bo‘lgani uchun barcha bo‘limlar serverda chiziladi, tanlov esa URL hash’ida (#news).
 * Panel o‘ramlari display:contents — V26 dagi kabi bloklar main’ning bevosita bolalaridek joylashadi.
 */
export function OrgTabs({ label, tabs }: { label: string; tabs: OrgTab[] }) {
  const first = tabs[0]?.key ?? ''
  const [active, setActive] = useState(first)
  useEffect(() => {
    const sync = () => {
      const key = decodeURIComponent(location.hash.replace(/^#/, ''))
      setActive(tabs.some((t) => t.key === key) ? key : first)
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [tabs, first])
  return (
    <>
      <nav className="v5-tabs v6-scrolltabs" aria-label={label}>
        {tabs.map((t) => (
          <a key={t.key} href={`#${t.key}`} aria-current={active === t.key ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      {tabs.map((t) => (
        <div key={t.key} id={`org-tab-${t.key}`} style={{ display: active === t.key ? 'contents' : 'none' }}>
          {t.panel}
        </div>
      ))}
    </>
  )
}
