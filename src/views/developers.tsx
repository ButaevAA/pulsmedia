import type { Metadata } from 'next'

import { InfoPage } from '@/components/pages/InfoPage'
import { JsonLd } from '@/components/site/JsonLd'
import { getArticleDictionary } from '@/lib/dict-article'
import { DEVELOPER_EXAMPLES, getDevelopersDictionary } from '@/lib/dict-developers'
import { getPagesDictionary } from '@/lib/dict-pages'
import type { Locale } from '@/lib/i18n'
import { getOrgContext } from '@/lib/info-pages'
import { infoPageGraph } from '@/lib/jsonld'
import { href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { ViewProps } from './types'

/** Dasturchilar: Public Data API (/uz/api/). V26 da yo‘q — InfoPage shabloni bilan, matn dict-developers.ts da. */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const t = getDevelopersDictionary(locale)
  return pageMetadata({
    locale,
    path: href(locale, 'developers'),
    title: t.seoTitle,
    description: t.seoDescription,
    languages: hreflangs((l) => href(l, 'developers')),
  })
}

export async function View({ locale }: ViewProps) {
  const t = getDevelopersDictionary(locale)
  const { settings, founder } = await getOrgContext(locale)
  const ld = infoPageGraph({ locale, path: href(locale, 'developers'), name: t.title, description: t.lead, homeName: getArticleDictionary(locale).home, settings, founder })
  return (
    <InfoPage locale={locale} kicker={getPagesDictionary(locale).kicker} title={t.title} lead={t.lead} paragraphs={t.paragraphs} code={DEVELOPER_EXAMPLES}>
      <JsonLd data={ld} />
    </InfoPage>
  )
}
