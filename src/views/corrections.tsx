import type { Metadata } from 'next'
import Link from 'next/link'

import { JsonLd } from '@/components/site/JsonLd'
import { sectionOf } from '@/lib/articles'
import { getArticleDictionary } from '@/lib/dict-article'
import { getPagesDictionary } from '@/lib/dict-pages'
import { formatDate } from '@/lib/format'
import type { Locale } from '@/lib/i18n'
import { getCorrections, getInfoPages, getOrgContext, infoLanguages } from '@/lib/info-pages'
import { infoPageGraph } from '@/lib/jsonld'
import { articleHref, href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { ViewProps } from './types'

/**
 * Tuzatishlar va aniqlashtirishlar (V26 #/corrections, p-patch: info('corrections')).
 * V26 namunaviy “revisions” o‘rniga: nashr qilingan materiallardagi haqiqiy “Tuzatish izohi”, eng yangisi birinchi.
 * Ro‘yxat bo‘sh bo‘lsa — halol bo‘sh holat (CMSdagi matn).
 */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const page = (await getInfoPages(locale)).corrections
  if (!page?.title) return null
  return pageMetadata({
    locale,
    path: href(locale, 'corrections'),
    title: page.seoTitle || page.title,
    description: page.seoDescription || page.lead,
    languages: hreflangs((l) => href(l, 'corrections'), await infoLanguages('corrections')),
  })
}

export async function View({ locale }: ViewProps) {
  const page = (await getInfoPages(locale)).corrections
  if (!page?.title) return null
  const [rows, { settings, founder }] = await Promise.all([getCorrections(locale), getOrgContext(locale)])
  const ld = infoPageGraph({ locale, path: href(locale, 'corrections'), name: page.title, description: page.lead, homeName: getArticleDictionary(locale).home, settings, founder })
  return (
    <>
      <JsonLd data={ld} />
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">{getPagesDictionary(locale).kicker}</div>
          <h1>{page.title}</h1>
          <p>{page.lead}</p>
        </div>
      </div>
      {rows.map(({ article: a, note, at }) => {
        const label = [page.itemLabel, at ? formatDate(new Date(at), locale) : null].filter(Boolean).join(' · ')
        return (
          <article className="v6-result" key={a.id}>
            {label ? <span className="v5-genre">{label}</span> : null}
            <h3>
              <Link href={articleHref(locale, sectionOf(a)?.key, a.slug)}>{a.title}</Link>
            </h3>
            <p>{note}</p>
          </article>
        )
      })}
      {!rows.length && page.emptyText ? <div className="v5-empty">{page.emptyText}</div> : null}
    </>
  )
}
