import type { Metadata } from 'next'
import Link from 'next/link'
import { cache } from 'react'

import { CoverImage } from '@/components/article/CoverImage'
import { StoryCard } from '@/components/cards/StoryCard'
import { InterestButton, PremiumSoonButton } from '@/components/org/PremiumActions'
import { isLiveIn, payloadClient } from '@/lib/articles'
import { getArticleDictionary } from '@/lib/dict-article'
import { getOrgDictionary } from '@/lib/dict-org'
import type { Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'
import type { Media } from '@/payload-types'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { ViewProps } from './types'

const getPremium = cache(async (locale: Locale) => {
  const payload = await payloadClient()
  return payload.findGlobal({ slug: 'premium-page', locale, depth: 1 })
})

/** V26 A.filter(a => a.premium): shu tilda nashr qilingan premium materiallar (yangisi birinchi). */
const getPremiumArticles = cache(async (locale: Locale) => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 1,
    limit: 12,
    sort: ['-publishedAt', 'id'],
    where: { and: [{ _status: { equals: 'published' } }, { liveLocales: { in: [locale] } }, { isPremium: { equals: true } }] },
  })
  return res.docs.filter((a) => isLiveIn(a, locale))
})

/** Puls Premium (V26 #/premium, yakuniy p-yamoqlari bilan). To‘lov ulanmagan: hech qanday obuna yaratilmaydi. */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const page = await getPremium(locale)
  if (!page.title) return null
  const d = getOrgDictionary(locale)
  // V26: sarlavha — sahifa h1 matni (“Qarorlar uchun chuqurroq kontekst. | puls.”).
  return pageMetadata({
    locale,
    path: href(locale, 'premium'),
    title: page.seoTitle || page.title || d.premiumKicker,
    description: page.seoDescription || page.lead,
    languages: hreflangs((l) => href(l, 'premium')),
    image: page.image && typeof page.image === 'object' ? (page.image as Media) : null,
  })
}

export async function View({ locale }: ViewProps) {
  const page = await getPremium(locale)
  if (!page.title) return null
  const d = getOrgDictionary(locale)
  const t = getArticleDictionary(locale)
  const items = await getPremiumArticles(locale)
  const image = page.image && typeof page.image === 'object' ? (page.image as Media) : null
  const plans = (page.plans ?? []).filter((p) => p.name)
  const products = (page.products ?? []).filter((p) => p.title)
  const rows = page.compareRows ?? []
  return (
    <>
      <section className="v6-premium-lead">
        <div>
          <span className="v5-kicker">{d.premiumKicker}</span>
          <h1>{page.title}</h1>
          <p>{page.lead}</p>
          <a className="v5-btn v5-btn-primary" href="#plans">
            {d.seePlans}
          </a>
        </div>
        {image ? (
          <figure className="v6-photo">
            <CoverImage media={image} alt={image.alt || page.title} />
            {image.caption ? <figcaption>{image.caption}</figcaption> : null}
          </figure>
        ) : null}
      </section>
      {products.length ? (
        <section className="v5-block">
          <h2>{page.productsTitle}</h2>
          <div className="v6-premium-products">
            {products.map((p) => (
              <article key={p.id} className="v6-result">
                <span className="v5-genre" />
                <h3>{p.link ? <Link href={p.link}>{p.title}</Link> : p.title}</h3>
                <p>{p.text}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
      <div id="plans">
        <div className="v5-pagehead">
          <div>
            <div className="v5-kicker">{d.kicker}</div>
            <h2>{page.plansTitle}</h2>
            <p>{page.plansLead}</p>
          </div>
          <PremiumSoonButton label={d.soon} toast={d.soonToast} />
        </div>
        {plans.length ? (
          <div className="v5-plans">
            {plans.map((p) => (
              <section key={p.id} className={p.featured ? 'v5-plan v5-plan-featured' : 'v5-plan'}>
                <div className="v5-kicker">{d.premiumKicker}</div>
                <h2>{p.name}</h2>
                <p>{p.text}</p>
                <ul>
                  {(p.features ?? []).map((f) => (
                    <li key={f.id}>{f.text}</li>
                  ))}
                </ul>
                <p className="v5-tiny" style={{ marginBottom: 18 }}>
                  {p.note}
                </p>
                <InterestButton plan={p.name} primary={!!p.featured} label={d.interest} savedLabel={d.interestSaved} toast={d.interestToast(p.name)} />
              </section>
            ))}
          </div>
        ) : null}
        {items.length ? (
          <section className="v5-block">
            <div className="v5-sectionhead">
              <h2>{page.materialsTitle}</h2>
            </div>
            <div className="v5-cards">
              {items.map((a) => (
                <StoryCard key={a.id} article={a} locale={locale} t={t} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
      {rows.length && plans.length ? (
        <section className="v5-block">
          <h2>{page.compareTitle}</h2>
          <div className="v5-table-wrap">
            <table className="v5-table">
              <thead>
                <tr>
                  <th>{page.compareFirstColumn}</th>
                  {plans.map((p) => (
                    <th key={p.id}>{p.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const values = r.values ?? []
                  return (
                    <tr key={r.id}>
                      <td>{r.label}</td>
                      {values.length === 1 && plans.length > 1 ? (
                        <td colSpan={plans.length}>{values[0]?.text}</td>
                      ) : (
                        plans.map((p, i) => <td key={p.id}>{values[i]?.text}</td>)
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  )
}
