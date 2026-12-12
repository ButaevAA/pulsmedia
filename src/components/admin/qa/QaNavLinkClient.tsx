'use client'

import { Link, NavGroup } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'

import { QA_TITLE, QA_VIEW_URL } from './constants'

/** Yon menyudagi “SEO/GEO QA” havolasi (Payload nav__link uslubida). */
export function QaNavLinkClient() {
  const pathname = usePathname()
  const active = pathname === QA_VIEW_URL || pathname?.startsWith(`${QA_VIEW_URL}/`)
  const label = (
    <>
      {active && <div className="nav__link-indicator" />}
      <span className="nav__link-label">{QA_TITLE} ish ro‘yxati</span>
    </>
  )
  return (
    <NavGroup label="Sifat nazorati">
      {active ? (
        <div className="nav__link" id="nav-seo-geo-qa">
          {label}
        </div>
      ) : (
        <Link className="nav__link" href={QA_VIEW_URL} id="nav-seo-geo-qa" prefetch={false}>
          {label}
        </Link>
      )}
    </NavGroup>
  )
}
