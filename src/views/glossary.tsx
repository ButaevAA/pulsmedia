import type { Metadata } from 'next'
import Link from 'next/link'

import { JsonLd } from '@/components/site/JsonLd'
import { getArticleDictionary } from '@/lib/dict-article'
import { getPagesDictionary } from '@/lib/dict-pages'
import { getTermsIn, glossaryLocales } from '@/lib/glossary-data'
import type { Locale } from '@/lib/i18n'
import { glossaryIndexGraph } from '@/lib/jsonld'
import { href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { ViewProps } from './types'

/**
 * Lug‘at ro‘yxati (/uz/lugat/). V26 da shablon yo‘q: mavzular ro‘yxati shabloni (v5-pagehead + v5-topics-grid)
 * bilan yig‘ilgan (PLAN.md 11). Atamasi yo‘q tilda — halol bo‘sh holat va noindex.
 */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const d = getPagesDictionary(locale)
  const [terms, langs] = await Promise.all([getTermsIn(locale), glossaryLocales()])
  return pageMetadata({
    locale,
    path: href(locale, 'glossary'),
    title: d.glossaryTitle,
    description: d.glossaryDesc,
    languages: hreflangs((l) => href(l, 'glossary'), langs),
    noindex: !terms.length,
  })
}

export async function View({ locale }: ViewProps) {
  const d = getPagesDictionary(locale)
  const terms = await getTermsIn(locale)
  const ld = glossaryIndexGraph({
    locale,
    path: href(locale, 'glossary'),
    name: d.glossaryTitle,
    description: d.glossaryDesc,
    homeName: getArticleDictionary(locale).home,
    terms: terms.map((t) => ({ key: t.key, name: t.term[locale]!, description: t.short[locale], path: href(locale, 'glossary', t.slug[locale]!) })),
  })
  return (
    <>
      <JsonLd data={ld} />
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">{d.kicker}</div>
          <h1>{d.glossaryTitle}</h1>
          <p>{d.glossaryDesc}</p>
        </div>
      </div>
      {terms.length ? (
        <div className="v5-topics-grid">
          {terms.map((t) => {
            const url = href(locale, 'glossary', t.slug[locale]!)
            return (
              <section className="v5-topic-panel" key={t.id}>
                <div className="v5-kicker">{d.termKicker}</div>
                <h2>
                  <Link href={url}>{t.term[locale]}</Link>
                </h2>
                <p>{t.short[locale]}</p>
                <div className="v5-actions">
                  <Link className="v5-link" href={url}>
                    {d.open}
                  </Link>
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <div className="v5-empty">{d.glossaryEmpty}</div>
      )}
    </>
  )
}
