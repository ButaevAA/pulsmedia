import type { Metadata } from 'next'
import Link from 'next/link'
import { cache } from 'react'

import { Icon } from '@/components/Icon'
import { JsonLd } from '@/components/site/JsonLd'
import { payloadClient } from '@/lib/articles'
import { getDictionary } from '@/lib/dictionaries'
import { getOrgDictionary } from '@/lib/dict-org'
import { getArticleDictionary } from '@/lib/dict-article'
import type { Locale } from '@/lib/i18n'
import { aboutGraph } from '@/lib/jsonld'
import { FOUNDER_SLUG, href, TELEGRAM_URL } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'
import type { Author } from '@/payload-types'

import type { ViewProps } from './types'

const getAbout = cache(async (locale: Locale) => {
  const payload = await payloadClient()
  const [page, settings] = await Promise.all([
    payload.findGlobal({ slug: 'about-page', locale, depth: 0 }),
    payload.findGlobal({ slug: 'site-settings', locale, depth: 1 }),
  ])
  // Asoschi: Sayt sozlamalaridagi “Asoschi”, bo‘lmasa asoschi slugi bo‘yicha.
  let founder = settings.founder && typeof settings.founder === 'object' ? (settings.founder as Author) : null
  if (!founder) {
    const res = await payload.find({ collection: 'authors', locale, depth: 0, limit: 1, where: { slug: { equals: FOUNDER_SLUG } } })
    founder = res.docs[0] ?? null
  }
  return { page, settings, founder }
})

/** Loyiha haqida (V26 #/about → info('about')). */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const { page } = await getAbout(locale)
  if (!page.title) return null
  return pageMetadata({
    locale,
    path: href(locale, 'about'),
    title: page.seoTitle || page.title,
    description: page.seoDescription || page.lead,
    languages: hreflangs((l) => href(l, 'about')),
  })
}

export async function View({ locale }: ViewProps) {
  const data = await getAbout(locale)
  const { page, founder } = data
  if (!page.title) return null
  const d = getOrgDictionary(locale)
  const t = getDictionary(locale)
  const ld = aboutGraph({ locale, settings: data.settings, founder, name: page.title, description: page.lead || undefined, homeName: getArticleDictionary(locale).home })
  return (
    <section style={{ maxWidth: 760, margin: 'auto' }}>
      <JsonLd data={ld} />
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">{d.kicker}</div>
          <h1>{page.title}</h1>
          <p>
            {page.lead}
            {page.showFounder !== false && founder ? (
              <>
                {' '}
                {d.founder} <Link href={href(locale, 'authors', founder.slug)}>{founder.name}</Link>.
              </>
            ) : null}
          </p>
        </div>
      </div>
      <div className="v5-read-body">
        {(page.paragraphs ?? []).map((x) => (
          <p key={x.id}>{x.text}</p>
        ))}
      </div>
      <div className="v5-space">
        <a className="v5-btn v5-btn-primary" href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" data-channel="" data-p7-placement="page_cta" aria-label={t.telegramJoin}>
          <Icon name="send" />
          <span>{t.telegramJoin}</span>
        </a>
      </div>
    </section>
  )
}
