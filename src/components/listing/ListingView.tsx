import { Fragment } from 'react'
import Link from 'next/link'

import { StoryCard } from '@/components/cards/StoryCard'
import { getArticleDictionary } from '@/lib/dict-article'
import type { Locale } from '@/lib/i18n'
import { CHANNEL_URL, promoSvg, promoText } from '@/lib/promo'
import type { Article } from '@/payload-types'

/** V26 listing(): sarlavha + kartalar, o‘ngda Telegram banneri (p25-list-layout). */
export function ListingView({
  locale,
  title,
  description,
  items,
  page,
  totalPages,
  basePath,
}: {
  locale: Locale
  title: string
  description: string
  items: Article[]
  page: number
  totalPages: number
  basePath: string
}) {
  const t = getArticleDictionary(locale)
  const join = promoText(locale).join
  const pageHref = (n: number) => (n <= 1 ? basePath : `${basePath}?page=${n}`)
  return (
    <div className="p25-list-layout">
      <div className="p25-list-main">
        <div className="v5-pagehead">
          <div>
            <div className="v5-kicker">puls.</div>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
        </div>
        <div className="v5-cards">
          {items.length ? (
            items.map((a, i) => (
              <Fragment key={a.id}>
                <StoryCard article={a} locale={locale} t={t} eager={i === 0 && page === 1} />
                {/* V26: 7 va undan ko‘p karta bo‘lsa, 6-kartadan keyin mobil Telegram banneri. */}
                {i === 5 && items.length >= 7 ? (
                  <div className="p25-mobile-slot" data-p25-slot="mobile">
                    <Banner kind="mobile" placement="listing_feed" locale={locale} join={join} />
                  </div>
                ) : null}
              </Fragment>
            ))
          ) : (
            <div className="v5-empty">
              <strong>{t.emptyTitle}</strong>
              {t.emptyText}
            </div>
          )}
        </div>
        {totalPages > 1 ? (
          // V26 da sahifalash yo‘q (namuna kam); mavjud tugma uslubida minimal navigatsiya.
          <nav className="v5-actions" aria-label={t.pageLabel} style={{ marginTop: 24 }}>
            {page > 1 ? (
              <Link className="v5-btn" href={pageHref(page - 1)} rel="prev">
                {t.newer}
              </Link>
            ) : null}
            {page < totalPages ? (
              <Link className="v5-btn" href={pageHref(page + 1)} rel="next">
                {t.older}
              </Link>
            ) : null}
          </nav>
        ) : null}
      </div>
      <aside className="p25-list-aside" aria-label="puls. Telegram">
        <div className="p25-right-slot" data-p25-slot="right">
          <Banner kind="rail" placement="listing_rail" locale={locale} join={join} />
        </div>
      </aside>
    </div>
  )
}

/** V26 P25_PROMO.link(): Telegram banneri havolasi. */
function Banner({ kind, placement, locale, join }: { kind: 'rail' | 'mobile'; placement: string; locale: Locale; join: string }) {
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
