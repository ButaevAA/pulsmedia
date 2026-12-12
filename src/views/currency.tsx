import type { Metadata } from 'next'
import Link from 'next/link'

import { CurrencyConverter } from '@/components/currency/CurrencyConverter'
import { NewsRow } from '@/components/data/NewsRow'
import { Banner } from '@/components/promo/Banner'
import { SectionPromo } from '@/components/promo/SectionPromo'
import { payloadClient, recentPool, sectionOf, topicsOf } from '@/lib/articles'
import { getCbuNextRates, getCbuRates, type CbuRate } from '@/lib/cbu'
import { getArticleDictionary } from '@/lib/dict-article'
import { getCurrencyDictionary } from '@/lib/dict-currency'
import { formatDate, formatNumber, formatSigned } from '@/lib/format'
import type { Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { SlugViewProps } from './types'

/** V26 P12_FX.currencies tartibida (cbu.ts ham shu uchtasini oladi). */
export const CURRENCY_CODES = ['usd', 'eur', 'rub'] as const
const isCode = (slug: string): slug is (typeof CURRENCY_CODES)[number] => (CURRENCY_CODES as readonly string[]).includes(slug)

/** Valyuta sahifasi (V26 #/currency/:code → p12currencyPage). */
export async function metadata(locale: Locale, slug: string): Promise<Metadata | null> {
  if (!isCode(slug)) return null
  const c = getCurrencyDictionary(locale)
  const code = slug.toUpperCase()
  // V26 setMeta('Valyuta kurslari', …): sarlavha “Valyuta kurslari | puls.”; valyuta kodi tavsifda.
  return pageMetadata({ locale, path: href(locale, 'currency', slug), title: c.title, description: c.metaDesc(code), languages: hreflangs((l) => href(l, 'currency', slug)) })
}

function Delta({ value, locale }: { value: number; locale: Locale }) {
  return <span className={`p12-fx-diff ${value >= 0 ? 'p12-fx-up' : 'p12-fx-down'}`}>{formatSigned(value, locale)}</span>
}

/** V26 p12currencyPage related: Iqtisodiyot bo‘limi yoki “Iqtisodiyot” mavzusidagi 3 ta so‘nggi material. */
async function relatedArticles(locale: Locale) {
  const payload = await payloadClient()
  const topic = (await payload.find({ collection: 'topics', locale: 'uz', depth: 0, limit: 1, where: { slug: { equals: 'iqtisodiyot' } } })).docs[0]
  const pool = await recentPool(locale)
  return pool.filter((a) => sectionOf(a)?.key === 'economy' || (topic && topicsOf(a).some((t) => t.id === topic.id))).slice(0, 3)
}

export async function View({ locale, slug }: SlugViewProps) {
  if (!isCode(slug)) return null
  const c = getCurrencyDictionary(locale)
  const t = getArticleDictionary(locale)
  const snapshot = await getCbuRates()
  const next = await getCbuNextRates(snapshot)
  const code = slug.toUpperCase()
  const current = snapshot?.rates.find((r) => r.code === code)
  const nextOf = (r: CbuRate) => next?.find((n) => n.code === r.code)
  const today = snapshot ? formatDate(snapshot.rates[0].date, locale) : ''
  const related = await relatedArticles(locale)
  const tabs = (label: string) => (
    <nav className="p12-fx-tabs" aria-label={label}>
      {CURRENCY_CODES.map((x) => (
        <Link key={x} href={href(locale, 'currency', x)} aria-current={x === slug ? 'page' : undefined}>
          {x.toUpperCase()}
        </Link>
      ))}
    </nav>
  )
  return (
    <div className="p12-fx-layout">
      <div className="p12-fx-main">
        <header className="p12-fx-heading">
          <div className="v5-kicker">{c.kicker}</div>
          <h1>{c.title}</h1>
          <p>{c.desc}</p>
        </header>
        <SectionPromo placement="currency_partner" locale={locale} />
        <section className="p12-fx-section">
          <h2>{c.officialTitle}</h2>
          <p className="p12-fx-note">{c.officialNote}</p>
          {snapshot ? (
            <>
              <table className="p12-fx-table p12-fx-official">
                <thead>
                  <tr>
                    <th scope="col">{c.currencyCol}</th>
                    <th scope="col">{today}</th>
                    {next ? <th scope="col">{formatDate(next[0].date, locale)}</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {snapshot.rates.map((r) => {
                    const n = nextOf(r)
                    return (
                      <tr key={r.code}>
                        <td className="p12-fx-name">
                          <Link href={href(locale, 'currency', r.code.toLowerCase())}>{r.code}</Link>
                          <small>{c.names[r.code]}</small>
                        </td>
                        <td>
                          <strong>{formatNumber(r.rate, locale)}</strong>
                          <Delta value={r.diff} locale={locale} />
                        </td>
                        {next ? (
                          <td>
                            {n ? (
                              <>
                                <strong>{formatNumber(n.rate, locale)}</strong>
                                <Delta value={n.rate - r.rate} locale={locale} />
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                        ) : null}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p className="p12-fx-note">
                {c.officialSource(today)}
                <a href="https://cbu.uz/uz/arkhiv-kursov-valyut/" target="_blank" rel="noopener noreferrer">
                  {c.officialSourceLink}
                </a>
                {c.officialSourceTail}
              </p>
            </>
          ) : (
            <p className="p12-fx-note" role="status">
              {c.officialUnavailable}
            </p>
          )}
        </section>
        <section className="p12-fx-section" aria-labelledby="p12-fx-banks-title">
          <h2 id="p12-fx-banks-title">{c.banksTitle}</h2>
          <p className="p12-fx-note">{c.banksNote}</p>
          {tabs(c.banksTabs)}
          <div className="p12-fx-bank-tools">
            <label className="p12-fx-search">
              <span className="v5-sr-only">{c.bankSearch}</span>
              <input id="p12-fx-bank-query" type="search" placeholder={c.bankSearchPlaceholder} aria-label={c.bankSearchPlaceholder} defaultValue="" disabled />
            </label>
            <span id="p12-fx-bank-count" className="p12-fx-bank-count">
              {c.bankCount}
            </span>
          </div>
          <table className="p12-fx-table p12-fx-banks">
            <thead>
              <tr>
                <th scope="col">{c.bankCol}</th>
                {/* Saralash bank kurslari ulanganda ishlaydi; hozircha tugmalar faol emas. */}
                <th scope="col" aria-sort="none">
                  <button type="button" disabled>
                    {c.bankSale}
                  </button>
                </th>
                <th scope="col" aria-sort="none">
                  <button type="button" disabled>
                    {c.bankPurchase}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody id="p12-fx-bank-body">
              <tr>
                <td colSpan={3} className="p12-fx-empty">
                  {c.banksEmpty}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="p12-fx-note">{c.banksFoot}</p>
        </section>
        <section className="p12-fx-section p12-fx-faq">
          <h2>{c.faqTitle}</h2>
          {c.faq.map(([title, body]) => (
            <details key={title}>
              <summary>{title}</summary>
              <p>{body}</p>
            </details>
          ))}
        </section>
        {related.length ? (
          <section className="p12-fx-section p12-fx-related">
            <h2>{c.relatedTitle}</h2>
            {related.map((a) => (
              <NewsRow key={a.id} article={a} locale={locale} t={t} />
            ))}
          </section>
        ) : null}
      </div>
      <aside className="p12-fx-aside">
        {current ? (
          <CurrencyConverter
            locale={locale}
            code={code}
            rate={current.rate}
            labels={{
              title: c.converterTitle,
              amount: c.amount,
              invalid: c.invalid,
              note: c.converterNote(today),
              invertCode: c.invert(code, 'UZS'),
              invertUzs: c.invert('UZS', code),
            }}
          />
        ) : null}
        <div className="p25-right-slot" data-p25-slot="right">
          <Banner kind="rail" placement="article_rail" locale={locale} />
        </div>
      </aside>
    </div>
  )
}
