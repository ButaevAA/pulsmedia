import type { Locale } from '@/lib/i18n'
import { CHANNEL_URL, promoSvg, promoText } from '@/lib/promo'

/** V26 P25_PROMO.link(): Telegram banneri havolasi (o‘ng ustun yoki mobil lenta). */
export function Banner({ kind, placement, locale }: { kind: 'rail' | 'mobile'; placement: string; locale: Locale }) {
  const join = promoText(locale).join
  return (
    <a
      className={`p25-banner p25-banner-${kind}`}
      href={CHANNEL_URL}
      target="_blank"
      rel="noopener noreferrer"
      data-channel=""
      data-p7-cta={placement}
      data-p25-placement={placement}
      aria-label={`${join} · @pulsnotes`}
      data-p7-placement={placement}
      dangerouslySetInnerHTML={{ __html: promoSvg(kind, locale, kind === 'mobile' ? 'feed' : 'default') }}
    />
  )
}
