import Link from 'next/link'

import { ContextAutoClose } from './ContextAutoClose'
import { ContextTopicLink } from './ContextTopicLink'

import type { CbuSnapshot } from '@/lib/cbu'
import type { Dictionary } from '@/lib/dictionaries'
import type { Locale } from '@/lib/i18n'
import { formatDate, formatNumber, formatSigned } from '@/lib/format'
import { href } from '@/lib/routes'

export type TopicLink = { label: string; href: string; activePrefix?: string }

/**
 * V26: details.p7-context (bozor qatori + mavzular qatori).
 * V26 da ≤920px da yopiq, kattaroqda ochiq. Inline skript bo‘yash (paint)dan oldin ishlaydi.
 */
export function ContextBar({
  locale,
  t,
  rates,
  topics,
}: {
  locale: Locale
  t: Dictionary
  rates: CbuSnapshot | null
  topics: TopicLink[]
}) {
  return (
    <>
      <details className="p7-context" id="p7-context" open>
        <summary>{t.contextSummary}</summary>
        <section className="v5-marketbar" aria-label={t.marketLabel}>
          {rates ? (
            <>
              <div className="v5-market-status">
                {t.marketPrefix} · {formatDate(rates.rates[0].date, locale)}
              </div>
              {rates.rates.map((r) => (
                <Link key={r.code} href={href(locale, 'currency', r.code.toLowerCase())} className="v5-market">
                  <span>{r.code} / UZS</span>
                  <strong>{formatNumber(r.rate, locale)}</strong>
                  <span className={`p12-fx-diff ${r.diff >= 0 ? 'p12-fx-up' : 'p12-fx-down'}`}>{formatSigned(r.diff, locale)}</span>
                </Link>
              ))}
            </>
          ) : (
            <div className="v5-market-status">{t.marketUnavailable}</div>
          )}
        </section>
        <nav className="v5-topicsbar" aria-label={t.topicsLabel}>
          <span>{t.topicsTitle}</span>
          {topics.map((tp) => (
            <ContextTopicLink key={tp.href} href={tp.href} activePrefix={tp.activePrefix}>
              {tp.label}
            </ContextTopicLink>
          ))}
        </nav>
      </details>
      <script
        dangerouslySetInnerHTML={{
          __html: "(function(){var d=document.getElementById('p7-context');if(d&&matchMedia('(max-width:920px)').matches)d.open=false})()",
        }}
      />
      <ContextAutoClose />
    </>
  )
}
