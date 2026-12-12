import type { Metadata } from 'next'

import { InfoPage } from '@/components/pages/InfoPage'
import { JsonLd } from '@/components/site/JsonLd'
import { getArticleDictionary } from '@/lib/dict-article'
import { getPagesDictionary } from '@/lib/dict-pages'
import type { Locale } from '@/lib/i18n'
import { getInfoPages, getOrgContext, infoLanguages } from '@/lib/info-pages'
import { infoPageGraph } from '@/lib/jsonld'
import { href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { ViewProps } from './types'

/** Tahririy siyosat (V26 #/policy → info('policy')). Matn: Axborot sahifalari → Tahririy siyosat. */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const page = (await getInfoPages(locale)).policy
  if (!page?.title) return null
  return pageMetadata({
    locale,
    path: href(locale, 'policy'),
    title: page.seoTitle || page.title,
    description: page.seoDescription || page.lead,
    languages: hreflangs((l) => href(l, 'policy'), await infoLanguages('policy')),
  })
}

export async function View({ locale }: ViewProps) {
  const page = (await getInfoPages(locale)).policy
  if (!page?.title) return null
  const { settings, founder } = await getOrgContext(locale)
  const ld = infoPageGraph({ locale, path: href(locale, 'policy'), name: page.title, description: page.lead, homeName: getArticleDictionary(locale).home, settings, founder })
  return (
    <InfoPage locale={locale} kicker={getPagesDictionary(locale).kicker} title={page.title} lead={page.lead} paragraphs={(page.paragraphs ?? []).map((x) => x.text)}>
      <JsonLd data={ld} />
    </InfoPage>
  )
}
