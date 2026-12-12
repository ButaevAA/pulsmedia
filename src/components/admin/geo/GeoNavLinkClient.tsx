'use client'

import { Link, NavGroup } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'

import { GEO_TITLE, GEO_VIEW_URL } from './constants'

/** Yon menyudagi “GEO Analytics” havolasi (Payload nav__link uslubida). */
export function GeoNavLinkClient() {
  const pathname = usePathname()
  const active = pathname === GEO_VIEW_URL || pathname?.startsWith(`${GEO_VIEW_URL}/`)
  const label = (
    <>
      {active && <div className="nav__link-indicator" />}
      <span className="nav__link-label">{GEO_TITLE}</span>
    </>
  )
  return (
    <NavGroup label="GEO tahlil">
      {active ? (
        <div className="nav__link" id="nav-geo-analytics">
          {label}
        </div>
      ) : (
        <Link className="nav__link" href={GEO_VIEW_URL} id="nav-geo-analytics" prefetch={false}>
          {label}
        </Link>
      )}
    </NavGroup>
  )
}
