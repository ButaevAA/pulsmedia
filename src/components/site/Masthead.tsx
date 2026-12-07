import Link from 'next/link'

import { Icon } from '@/components/Icon'
import type { Dictionary } from '@/lib/dictionaries'
import type { Locale } from '@/lib/i18n'
import { href, TELEGRAM_URL } from '@/lib/routes'

import { MenuToggle } from './MenuToggle'

/** V26: section.p7-channel-top.p11-masthead (JS yakuniy holati). */
export function Masthead({ locale, t }: { locale: Locale; t: Dictionary }) {
  return (
    <section className="p7-channel-top p11-masthead" aria-label="puls" data-p7-cta="top_banner" role="banner">
      <div className="p7-top-inner">
        <div className="p11-masthead-brand">
          <Link className="p11-masthead-wordmark" href={href(locale)} aria-label={t.brandLabel}>
            puls.
          </Link>
          <p className="p11-masthead-tagline">{t.tagline}</p>
        </div>
        <div className="p11-masthead-tools">
          <div className="v5-header-actions p11-utility-actions">
            <MenuToggle openLabel={t.menuOpen} closeLabel={t.menuClose} />
          </div>
          <a
            className="v5-btn v5-btn-primary p11-masthead-cta"
            href={TELEGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-channel=""
            data-p7-placement="top_banner"
            aria-label={t.telegramJoin}
          >
            <Icon name="send" />
            <span>{t.telegramJoin}</span>
          </a>
        </div>
      </div>
    </section>
  )
}
