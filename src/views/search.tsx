import type { Metadata } from 'next'
import Link from 'next/link'

import { SearchForm } from '@/components/reader/SearchForm'
import { getReaderDictionary } from '@/lib/dict-reader'
import { formatDate } from '@/lib/format'
import type { Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'
import { getFilterOptions, readQuery, RESULT_TYPES, runSearch } from '@/lib/search'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { ViewProps } from './types'

/** Qidiruv (V26 #/search). Ichki qidiruv natijalari indekslanmaydi (noindex, follow). */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const t = getReaderDictionary(locale)
  return pageMetadata({ locale, path: href(locale, 'search'), title: t.searchTitle, description: t.searchDesc, languages: hreflangs((l) => href(l, 'search')), noindex: true })
}

const fullDate = (day: string, locale: Locale) => (day ? formatDate(new Date(`${day}T12:00:00+05:00`), locale) : '')

export async function View({ locale, searchParams }: ViewProps) {
  const t = getReaderDictionary(locale)
  const query = readQuery(searchParams)
  const [options, { invalid, results }] = await Promise.all([getFilterOptions(locale), runSearch(locale, query)])
  const action = href(locale, 'search')
  return (
    <>
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">puls.</div>
          <h1>{t.searchTitle}</h1>
          <p>{t.searchDesc}</p>
        </div>
      </div>
      <SearchForm locale={locale} action={action} values={query} entities={options.entities} categories={options.categories} genres={options.genres} />
      <div className="v6-search-summary" role="status">
        {invalid ? t.invalidRange : t.summary(results.length)}
      </div>
      {RESULT_TYPES.map((type) => {
        const items = results.filter((x) => x.type === type)
        if (!items.length) return null
        return (
          <section className="v5-block v6-result-group" key={type}>
            <div className="v5-sectionhead">
              <h2>{t.groups[type]}</h2>
              <span>{items.length}</span>
            </div>
            {items.map((x) => (
              <article className="v6-result" key={x.url}>
                <span className="v5-genre">
                  {t.kinds[type]} · {fullDate(x.at, locale)}
                </span>
                <h3>
                  <Link href={x.url}>{x.title}</Link>
                </h3>
                <p>{x.desc}</p>
              </article>
            ))}
          </section>
        )
      })}
      {results.length ? null : (
        <div className="v5-empty">
          <strong>{t.noResultsTitle}</strong>
          {t.noResultsText}
          <div className="v5-space">
            <Link className="v5-btn" href={action}>
              {t.clearFilters}
            </Link>
          </div>
        </div>
      )}
    </>
  )
}
