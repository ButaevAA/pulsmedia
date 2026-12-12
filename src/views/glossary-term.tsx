import type { Metadata } from 'next'
import Link from 'next/link'

import { lexicalChildren, renderNodes } from '@/components/article/RichText'
import { JsonLd } from '@/components/site/JsonLd'
import { sectionOf } from '@/lib/articles'
import { formatLabels, getArticleDictionary } from '@/lib/dict-article'
import { getPagesDictionary } from '@/lib/dict-pages'
import { getTerm } from '@/lib/glossary-data'
import type { Locale } from '@/lib/i18n'
import { glossaryTermGraph } from '@/lib/jsonld'
import { articleHref, href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { SlugViewProps } from './types'

/**
 * Atama sahifasi (/uz/lugat/bnpl/). V26 da shablon yo‘q: axborot sahifasi (Tahririy siyosat) shabloni,
 * V26 dagi “Atamalar” bloki (v6-glossary) va qidiruv natijasi qatorlari (v6-result) bilan yig‘ilgan (PLAN.md 11).
 * JSON-LD: DefinedTerm + DefinedTermSet; hreflang faqat atama slugi va matni bor tillarga.
 */
export async function metadata(locale: Locale, slug: string): Promise<Metadata | null> {
  const data = await getTerm(locale, slug)
  if (!data) return null
  const { row } = data
  return pageMetadata({
    locale,
    path: href(locale, 'glossary', slug),
    title: `${row.term[locale]} — ${getPagesDictionary(locale).glossaryTitle}`,
    description: row.short[locale],
    languages: hreflangs((l) => (row.slug[l] ? href(l, 'glossary', row.slug[l]!) : null), row.langs),
  })
}

export async function View({ locale, slug }: SlugViewProps) {
  const data = await getTerm(locale, slug)
  if (!data) return null
  const { row, doc, related, topics, articles, sources } = data
  const d = getPagesDictionary(locale)
  const name = row.term[locale]!
  const aliases = (doc.aliases ?? []).map((x) => x.value).filter(Boolean)
  const explanation = renderNodes(lexicalChildren(doc.explanation))
  const ld = glossaryTermGraph({
    locale,
    term: { key: row.key, name, description: row.short[locale], path: href(locale, 'glossary', slug), aliases },
    setName: d.glossaryTitle,
    setPath: href(locale, 'glossary'),
    homeName: getArticleDictionary(locale).home,
    dateModified: doc.updatedAt,
  })
  return (
    <section style={{ maxWidth: 760, margin: 'auto' }}>
      <JsonLd data={ld} />
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">{d.glossaryTitle}</div>
          <h1>{name}</h1>
          <p>{row.short[locale]}</p>
        </div>
      </div>
      {explanation.length || doc.example || aliases.length || sources.length ? (
        <div className="v5-read-body">
          {explanation}
          {doc.example ? (
            <p>
              <strong>{d.example}:</strong> {doc.example}
            </p>
          ) : null}
          {aliases.length ? (
            <p>
              <strong>{d.aliases}:</strong> {aliases.join(', ')}
            </p>
          ) : null}
          {sources.length ? (
            <p>
              <strong>{d.sources}:</strong>{' '}
              {sources.map((s, i) => (
                <span key={s.id}>
                  {i ? ', ' : null}
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    {s.title || s.name}
                  </a>
                </span>
              ))}
            </p>
          ) : null}
        </div>
      ) : null}
      {related.length ? (
        <div className="v6-glossary">
          <strong>{d.relatedTerms}</strong>
          {related.map((t) => (
            <Link className="v5-btn" key={t.id} href={href(locale, 'glossary', t.slug[locale]!)}>
              {t.term[locale]}
            </Link>
          ))}
        </div>
      ) : null}
      {topics.length ? (
        <div className="v6-glossary">
          <strong>{d.topics}</strong>
          {topics.map((t) => (
            <Link className="v5-btn" key={t.id} href={href(locale, 'topic', t.slug)}>
              {t.name}
            </Link>
          ))}
        </div>
      ) : null}
      {articles.length ? (
        <section className="p18-hub-section">
          <h2>{d.relatedArticles}</h2>
          {articles.map((a) => (
            <article className="v6-result" key={a.id}>
              {a.format && formatLabels[a.format] ? <span className="v5-genre">{formatLabels[a.format][locale]}</span> : null}
              <h3>
                <Link href={articleHref(locale, sectionOf(a)?.key, a.slug)}>{a.title}</Link>
              </h3>
              {a.lead ? <p>{a.lead}</p> : null}
            </article>
          ))}
        </section>
      ) : null}
      <div className="v5-space">
        <Link className="v5-btn" href={href(locale, 'glossary')}>
          {d.allTerms}
        </Link>
      </div>
    </section>
  )
}
