import Link from 'next/link'

import { SITE } from '@/components/cards/StoryCard'
import { Icon } from '@/components/Icon'
import { chartNumber } from '@/lib/chart'
import { getArticleDictionary } from '@/lib/dict-article'
import { getDataDictionary } from '@/lib/dict-data'
import { LICENSE_NAME, LICENSE_URL, csvFilename, csvHref, getDatasetArticles, jsonHref, type DataSelection, type DataSet } from '@/lib/datasets'
import { formatDate } from '@/lib/format'
import { ORG_ID, WEBSITE_ID } from '@/lib/jsonld'
import type { Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'

import { DataChart } from './DataChart'
import { NewsRow } from './NewsRow'

/** /data/?dataset=…&entities=…&from=…&to=… — V26 #/data/{id}/{entities}/{from}/{to}. */
export function selectionHref(locale: Locale, ds: DataSet, entity?: string): string {
  const q = new URLSearchParams({ dataset: ds.slug, entities: entity ?? ds.series[0]?.slug ?? '', from: ds.years[0] ?? '', to: ds.years.at(-1) ?? '' })
  return `${href(locale, 'data')}?${q}`
}

const dayOf = (value: string | null | undefined, locale: Locale) => (value ? formatDate(new Date(value), locale) : '')

function datasetJsonLd(ds: DataSet, locale: Locale, sampleNote: string) {
  const url = SITE + href(locale, 'data', ds.slug)
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': `${url}#dataset`,
    name: ds.name,
    description: [ds.description, ds.method, ds.isSample ? sampleNote : ''].filter(Boolean).join(' '),
    url,
    inLanguage: locale,
    license: LICENSE_URL,
    isAccessibleForFree: true,
    creator: { '@type': 'NewsMediaOrganization', '@id': ORG_ID, name: 'puls.', url: `${SITE}/` },
    publisher: { '@id': ORG_ID },
    isPartOf: { '@id': WEBSITE_ID },
    dateModified: ds.updatedAt?.slice(0, 10),
    ...(ds.years.length ? { temporalCoverage: `${ds.years[0]}/${ds.years.at(-1)}` } : {}),
    variableMeasured: ds.series.map((s) => ({ '@type': 'PropertyValue', name: `${ds.name} — ${s.name}`, unitText: ds.unit })),
    ...(ds.version ? { version: String(ds.version) } : {}),
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: SITE + csvHref(locale, ds), license: LICENSE_URL },
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE + jsonHref(locale, ds), license: LICENSE_URL },
    ],
    includedInDataCatalog: { '@type': 'DataCatalog', name: 'Puls Data', url: SITE + href(locale, 'data') },
  }
}

/** V26 dataPage() — p11 tozalashidan keyingi yakuniy DOM. */
export async function DataPage({ locale, ds, all, sel }: { locale: Locale; ds: DataSet; all: DataSet[]; sel: DataSelection }) {
  const d = getDataDictionary(locale)
  const t = getArticleDictionary(locale)
  const articles = await getDatasetArticles(locale, ds)
  const ld = JSON.stringify(datasetJsonLd(ds, locale, d.sampleSchema)).replace(/</g, '\\u003c')
  const { series, from, to, years, compare, error } = sel
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">{d.kicker}</div>
          <h1>{d.title}</h1>
          <p>{d.desc}</p>
        </div>
        <a className="v5-btn v5-btn-primary" href={csvHref(locale, ds, sel)} download={csvFilename(ds, error ? { ...sel, from: ds.years[0], to: ds.years.at(-1) ?? '' } : sel)} type="text/csv">
          <Icon name="download" />
          {d.csv}
        </a>
      </div>
      <nav className="v5-tabs v6-scrolltabs" aria-label={d.tabsLabel}>
        {all.map((x) => (
          <Link key={x.slug} href={href(locale, 'data', x.slug)} aria-current={x.slug === ds.slug ? 'page' : undefined}>
            {x.name}
          </Link>
        ))}
      </nav>
      <form id="v6-data-form" className="v6-data-form" method="get" action={href(locale, 'data')}>
        <input type="hidden" name="dataset" value={ds.slug} />
        <fieldset>
          <legend>{d.orgsLegend}</legend>
          {ds.series.map((s) => (
            <label className="v6-check" key={s.slug}>
              <input type="checkbox" name="entities" value={s.slug} defaultChecked={series.some((v) => v.slug === s.slug)} />
              {s.name}
            </label>
          ))}
        </fieldset>
        <div className="v6-data-controls">
          <label className="v5-field">
            {d.from}
            <select className="v5-select" name="from" defaultValue={from}>
              {ds.years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
          <label className="v5-field">
            {d.to}
            <select className="v5-select" name="to" defaultValue={to}>
              {ds.years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
          <label className="v5-field">
            {d.compare}
            <select className="v5-select" name="compare" defaultValue={compare}>
              <option value="">{d.compareNone}</option>
              {all
                .filter((x) => x.slug !== ds.slug)
                .map((x) => (
                  <option key={x.slug} value={x.slug}>
                    {x.name}
                  </option>
                ))}
            </select>
          </label>
          <button className="v5-btn v5-btn-primary" type="submit">
            {d.submit}
          </button>
        </div>
      </form>
      {error ? (
        <div className="v6-error" role="alert">
          {d.errors[error]}
        </div>
      ) : (
        <section className="v5-data-panel">
          <div className="v5-sectionhead">
            <div>
              <div className="v5-kicker">{ds.unit}</div>
              <h2>{ds.name}</h2>
            </div>
            <span className="v5-sub">
              {from}–{to}
            </span>
          </div>
          <p>{ds.description}</p>
          <div className="v5-data-chart" data-dataset-id={ds.slug}>
            <DataChart data={ds} series={series} years={years} />
          </div>
          <div className="v5-chart-legend">
            {series.map((s) => (
              <span key={s.slug}>
                <i className="v5-swatch" style={{ background: s.color }} />
                <Link href={href(locale, 'organization', s.slug)}>{s.name}</Link>
              </span>
            ))}
          </div>
          <div className="v5-table-wrap">
            <table className="v5-table">
              <caption className="v6-table-caption">
                {ds.name} · {ds.unit} ·{' '}
                <a href={LICENSE_URL} rel="license noopener noreferrer" target="_blank" title={`${d.licenseLabel}: Creative Commons Attribution 4.0`}>
                  {LICENSE_NAME}
                </a>
              </caption>
              <thead>
                <tr>
                  <th>{d.organization}</th>
                  {years.map((y) => (
                    <th className="v5-num" key={y}>
                      {y}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {series.map((s) => (
                  <tr key={s.slug}>
                    <td>
                      <Link href={href(locale, 'organization', s.slug)}>{s.name}</Link>
                    </td>
                    {years.map((y) => (
                      <td className="v5-num" key={y}>
                        {chartNumber(s.values[ds.years.indexOf(y)])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <section className="v5-block v5-two">
        <div className="v5-panel">
          <h2>{d.methodTitle}</h2>
          <dl className="v6-kv">
            {(
              [
                [d.periodType, d.periodTypes[ds.periodType] ?? ds.periodType],
                [d.unit, ds.unit],
                [d.currency, ds.currency || d.notApplicable],
                [d.standard, ds.standard],
                [d.updated, dayOf(ds.updatedAt, locale)],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {ds.method ? <p>{ds.method}</p> : null}
          {ds.doc ? (
            <article className="v6-result">
              <span className="v5-genre">{d.documentTag}</span>
              <h3>{ds.doc.url ? <a href={ds.doc.url}>{ds.doc.title}</a> : ds.doc.title}</h3>
              <p>{[dayOf(ds.doc.date, locale), ds.doc.status].filter(Boolean).join(' · ')}</p>
            </article>
          ) : null}
        </div>
        <div>
          <h2>{d.explainTitle}</h2>
          {articles.map((a) => (
            <NewsRow key={a.id} article={a} locale={locale} t={t} />
          ))}
          <h2 className="v6-space">{d.otherTitle}</h2>
          {all
            .filter((x) => x.slug !== ds.slug)
            .map((x) => (
              <DatasetLink key={x.slug} ds={x} locale={locale} />
            ))}
        </div>
      </section>
    </>
  )
}

/** V26 dsLink(): boshqa to‘plamga havola. */
export function DatasetLink({ ds, locale }: { ds: DataSet; locale: Locale }) {
  return (
    <article className="v6-result">
      <span className="v5-genre">Puls Data</span>
      <h3>
        <Link href={selectionHref(locale, ds)}>{ds.name}</Link>
      </h3>
      <p>
        {ds.unit} · {ds.years[0]}–{ds.years.at(-1)}
      </p>
    </article>
  )
}

/** To‘plam topilmaganda (V26: head(‘Puls Data’, xato) + barcha to‘plamlar ro‘yxati). */
export function DataMissing({ locale, all, message }: { locale: Locale; all: DataSet[]; message: string }) {
  const d = getDataDictionary(locale)
  return (
    <>
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">{d.kicker}</div>
          <h1>{d.title}</h1>
          <p>{message}</p>
        </div>
      </div>
      {all.map((x) => (
        <DatasetLink key={x.slug} ds={x} locale={locale} />
      ))}
    </>
  )
}
