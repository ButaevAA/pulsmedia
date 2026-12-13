'use client'

import { Link, NavGroup } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'

import { STATS_VIEW_URL } from './constants'

/** Yon menyudagi “Maqolalar statistikasi” havolasi (Payload nav__link uslubida). */
export function StatsNavLinkClient() {
  const pathname = usePathname()
  const active = pathname === STATS_VIEW_URL || pathname?.startsWith(`${STATS_VIEW_URL}/`)
  const label = (
    <>
      {active && <div className="nav__link-indicator" />}
      <span className="nav__link-label">Maqolalar statistikasi</span>
    </>
  )
  return (
    <NavGroup label="Statistika">
      {active ? (
        <div className="nav__link" id="nav-statistika">
          {label}
        </div>
      ) : (
        <Link className="nav__link" href={STATS_VIEW_URL} id="nav-statistika" prefetch={false}>
          {label}
        </Link>
      )}
    </NavGroup>
  )
}
