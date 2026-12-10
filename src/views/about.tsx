import type { Metadata } from 'next'
import Link from 'next/link'
import { cache } from 'react'

import { Icon } from '@/components/Icon'
import { SITE } from '@/components/cards/StoryCard'
import { payloadClient } from '@/lib/articles'
import { getDictionary } from '@/lib/dictionaries'
import { getOrgDictionary } from '@/lib/dict-org'
import { locales, type Locale } from '@/lib/i18n'
import { FOUNDER_SLUG, href, TELEGRAM_URL } from '@/lib/routes'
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

/** Sayt identifikatsiyasi (Puls_SEO_GEO_Founder_Addon 7–8): NewsMediaOrganization + WebSite + asoschi Person, barqaror @id bilan. */
function aboutJsonLd(locale: Locale, data: Awaited<ReturnType<typeof getAbout>>) {
  const { page, settings, founder } = data
  const url = SITE + href(locale, 'about')
  const telegram = settings.telegramUrl || TELEGRAM_URL
  const sameAs = [telegram, ...(settings.organizationSameAs ?? []).map((x) => x.url)].filter((v, i, a) => v && a.indexOf(v) === i)
  const alternateName = (settings.alternateNames ?? []).map((x) => x.value).filter(Boolean)
  const founderId = founder?.jsonLdId || `${SITE}/#person-${FOUNDER_SLUG}`
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AboutPage',
        '@id': `${url}#webpage`,
        url,
        name: page.title,
        inLanguage: locale,
        isPartOf: { '@id': `${SITE}/#website` },
        about: { '@id': `${SITE}/#organization` },
      },
      {
        '@type': 'NewsMediaOrganization',
        '@id': `${SITE}/#organization`,
        name: settings.siteName || 'puls.',
        url: `${SITE}/`,
        ...(alternateName.length ? { alternateName } : {}),
        ...(page.lead ? { description: page.lead } : {}),
        sameAs,
        ...(founder ? { founder: { '@id': founderId } } : {}),
        publishingPrinciples: SITE + href(locale, 'policy'),
        correctionsPolicy: SITE + href(locale, 'corrections'),
      },
      { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: settings.siteName || 'puls.', publisher: { '@id': `${SITE}/#organization` } },
      ...(founder
        ? [
            {
              '@type': 'Person',
              '@id': founderId,
              name: founder.name,
              url: SITE + href(locale, 'authors', founder.slug),
              ...((founder.links ?? []).length ? { sameAs: (founder.links ?? []).map((l) => l.url) } : {}),
            },
          ]
        : []),
    ],
  }
}

/** Loyiha haqida (V26 #/about → info('about')). */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const { page } = await getAbout(locale)
  if (!page.title) return null
  return {
    title: page.seoTitle || page.title,
    description: page.seoDescription || page.lead || undefined,
    alternates: {
      canonical: href(locale, 'about'),
      languages: Object.fromEntries([...locales.map((l) => [l, href(l, 'about')]), ['x-default', href('uz', 'about')]]),
    },
  }
}

export async function View({ locale }: ViewProps) {
  const data = await getAbout(locale)
  const { page, founder } = data
  if (!page.title) return null
  const d = getOrgDictionary(locale)
  const t = getDictionary(locale)
  const ld = JSON.stringify(aboutJsonLd(locale, data)).replace(/</g, '\\u003c')
  return (
    <section style={{ maxWidth: 760, margin: 'auto' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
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
