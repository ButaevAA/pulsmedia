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

/** Aloqa (V26 #/contact → info("contact")). Matn: Axborot sahifalari → Aloqa. V26 da forma yo‘q: faqat Telegram havolasi. */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const page = (await getInfoPages(locale)).contact
  if (!page?.title) return null
  return pageMetadata({
    locale,
    path: href(locale, 'contact'),
    title: page.seoTitle || page.title,
    description: page.seoDescription || page.lead,
    languages: hreflangs((l) => href(l, 'contact'), await infoLanguages('contact')),
  })
}

export async function View({ locale }: ViewProps) {
  const page = (await getInfoPages(locale)).contact
  if (!page?.title) return null
  const { settings, founder } = await getOrgContext(locale)
  const ld = infoPageGraph({ locale, type: 'ContactPage', path: href(locale, 'contact'), name: page.title, description: page.lead, homeName: getArticleDictionary(locale).home, settings, founder })
  return (
    <InfoPage locale={locale} kicker={getPagesDictionary(locale).kicker} title={page.title} lead={page.lead} paragraphs={(page.paragraphs ?? []).map((x) => x.text)}>
      <JsonLd data={ld} />
    </InfoPage>
  )
}
