import type { Locale } from '@/lib/i18n'
import { CHANNEL_URL, promoText } from '@/lib/promo'

/** V26 P25_PROMO.sponsor(): ixcham kanal promosi (mavzu va valyuta sahifalari sarlavhasidan keyin). */
export function SectionPromo({ placement, locale }: { placement: 'topic_partner' | 'currency_partner'; locale: Locale }) {
  const c = promoText(locale)
  return (
    <aside className="p25-section-promo" data-p25-slot="partner" aria-label="puls. Telegram">
      <span className="p25-section-mark" aria-hidden="true">
        p.
      </span>
      <div>
        <span className="p25-section-kicker">puls. · Telegram</span>
        <strong>{placement === 'currency_partner' ? c.section : c.topic}</strong>
      </div>
      <a
        href={CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        data-channel=""
        data-p7-cta={placement}
        data-p25-placement={placement}
        data-p7-placement={placement}
      >
        {c.short}
      </a>
    </aside>
  )
}
