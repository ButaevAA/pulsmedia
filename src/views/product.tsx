import type { Metadata } from 'next'
import Link from 'next/link'

import { JsonLd } from '@/components/site/JsonLd'
import { isLiveIn, payloadClient } from '@/lib/articles'
import { getArticleDictionary } from '@/lib/dict-article'
import { getOrgDictionary } from '@/lib/dict-org'
import { getProductDictionary, productTypeLabel } from '@/lib/dict-product'
import { formatDate } from '@/lib/format'
import { todayISO } from '@/lib/home'
import { locales, type Locale } from '@/lib/i18n'
import { productGraph } from '@/lib/jsonld'
import { formatTermValue, selectTerms, STALE_AFTER_DAYS, termsDate, verification } from '@/lib/products'
import { getProduct } from '@/lib/products-data'
import { getOrganizationRegulations } from '@/lib/regulations-data'
import { href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'
import type { Article, FinancialProduct, Organization, Source, Topic } from '@/payload-types'

import { NewsRow, RowLink } from './organization'
import type { SlugViewProps } from './types'

const rel = <T,>(x: unknown) => (x && typeof x === 'object' ? (x as T) : null)
const idOf = (x: unknown) => (typeof x === 'number' ? x : rel<{ id: number }>(x)?.id)
const day = (value: string | null | undefined, locale: Locale) => (value ? formatDate(new Date(value), locale) : '')

/** Provayder shu tilda; nomi atoqli ot — shu tilda bo‘lmasa o‘zbekchasi (organization.tsx qoidasi). */
async function providerOf(p: FinancialProduct, locale: Locale): Promise<Organization | null> {
  const org = rel<Organization>(p.provider)
  if (!org) return null
  if (org.name) return org
  const payload = await payloadClient()
  const uz = await payload.findByID({ collection: 'organizations', id: org.id, locale: 'uz', depth: 0 }).catch(() => null)
  return uz?.name ? { ...org, name: uz.name } : null
}

/** “Batafsil material” + “Mahsulot tahlillari”: shu tilda nashr qilinganlari, kiritilgan tartibda. */
async function analysesOf(p: FinancialProduct, locale: Locale): Promise<Article[]> {
  const ids = [p.article, ...(p.relatedArticles ?? [])].map(idOf).filter((x, i, a): x is number => typeof x === 'number' && a.indexOf(x) === i)
  if (!ids.length) return []
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 1,
    limit: ids.length,
    where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }, { liveLocales: { in: [locale] } }] },
  })
  const byId = new Map(res.docs.filter((a) => isLiveIn(a, locale)).map((a) => [a.id, a]))
  return ids.map((id) => byId.get(id)).filter((a): a is Article => !!a)
}

export async function metadata(locale: Locale, slug: string): Promise<Metadata | null> {
  const p = await getProduct(locale, slug)
  if (!p) return null
  const provider = await providerOf(p, locale)
  if (!provider) return null
  const d = getProductDictionary(locale)
  const payload = await payloadClient()
  const all = await payload.findByID({ collection: 'financial-products', id: p.id, locale: 'all', depth: 0 })
  const names = (all.name ?? {}) as unknown as Partial<Record<Locale, string>>
  const ready = locales.filter((l) => names[l])
  return pageMetadata({
    locale,
    path: href(locale, 'product', p.slug),
    title: d.seoTitle(p.name, provider.name),
    description: p.description,
    languages: hreflangs((l) => href(l, 'product', p.slug), ready),
    ogTitle: p.name,
  })
}

/** Mahsulot sahifasi (V26 #/product/:id, yakuniy productPage()). */
export async function View({ locale, slug }: SlugViewProps) {
  const p = await getProduct(locale, slug)
  if (!p) return null
  const provider = await providerOf(p, locale)
  if (!provider) return null
  const d = getProductDictionary(locale)
  const od = getOrgDictionary(locale)
  const t = getArticleDictionary(locale)
  const today = todayISO()

  const { current } = selectTerms(p.terms ?? [], today)
  const asOf = termsDate(current)
  const check = verification(current, today)
  const typeLabel = p.categoryLabel || productTypeLabel(locale, p.productType)

  // V26 kv([['Turi', …], ['Shartlar sanasi', …], ...conditions]): joriy shartlar; qiymat yo‘q bo‘lsa — “ma’lumot yo‘q”.
  const rows: [string, React.ReactNode][] = [
    [d.type, typeLabel],
    [d.termsDate, asOf ? day(asOf, locale) : d.noData],
    ...current.map((x) => [x.label, formatTermValue(x, locale) ?? d.noData] as [string, string]),
  ]
  if (p.currency?.length) rows.push([d.currency, p.currency.join(', ')])
  if (p.eligibility) rows.push([d.eligibility, p.eligibility])
  if (check) rows.push([d.verified, check.stale ? `${day(check.verifiedAt, locale)} · ${d.stale(STALE_AFTER_DAYS)}` : day(check.verifiedAt, locale)])
  if (p.officialUrl)
    rows.push([
      d.officialPage,
      <a key="url" href={p.officialUrl} target="_blank" rel="noopener noreferrer">
        {p.officialUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
      </a>,
    ])

  // Manba: joriy shartlarning manbalari; ular kiritilmagan bo‘lsa — provayderning hisobot va hujjatlari (V26 docLink).
  const sources = current.map((x) => rel<Source>(x.sourceRef)).filter((s, i, a): s is Source => !!s && a.findIndex((y) => y?.id === s.id) === i)
  const providerPath = href(locale, 'organization', provider.slug)
  // Provayder hujjati uchun alohida hujjat sahifasi (/{til}/hujjat/{slug}/) bo‘lsa — o‘sha sahifaga:
  // avval migratsiya kaliti (legacyKey), keyin shu tildagi nom bo‘yicha. Topilmasa — avvalgidek.
  const regulations = sources.length ? [] : await getOrganizationRegulations(locale, provider.id)
  const norm = (t: string | null | undefined) => (t ?? '').trim().toLowerCase()
  const documentPage = (x: { id?: string | null; title?: string | null }) => {
    const hit =
      regulations.find((r) => x.id && r.legacyKey === `organizations:${provider.id}:documents:${x.id}`) ??
      regulations.find((r) => norm(r.title) && norm(r.title) === norm(x.title))
    return hit ? href(locale, 'document', hit.slug) : null
  }
  const sourceRows = sources.length
    ? sources.map((s) => (
        <RowLink key={`s-${s.id}`} title={s.title || s.name} desc={[day(s.documentDate, locale), s.title ? s.name : null].filter(Boolean).join(' · ')} url={s.url} tag={d.sourceTag} external />
      ))
    : (provider.documents ?? [])
        .filter((x) => x.title)
        .map((x) => (
          <RowLink
            key={`d-${x.id}`}
            title={x.title}
            desc={[day(x.date, locale), x.status].filter(Boolean).join(' · ')}
            url={documentPage(x) || x.url || `${providerPath}#documents`}
            tag={od.documentTag}
            external={!documentPage(x) && !!x.url}
          />
        ))
  const topics = (p.topics ?? []).map((x) => rel<Topic>(x)).filter((x): x is Topic => !!x?.name && !!x.slug)
  const analyses = await analysesOf(p, locale)

  const path = href(locale, 'product', p.slug)
  const ld = productGraph({
    locale,
    path,
    slug: p.slug,
    name: p.name,
    description: p.description,
    productType: p.productType,
    category: typeLabel,
    officialUrl: p.officialUrl,
    currency: p.currency ?? [],
    provider: { slug: provider.slug, name: provider.name, type: provider.type, website: provider.website },
    terms: current.map((x) => ({ label: x.label, value: x.value ?? null, unit: x.unit, currency: x.currency, effectiveFrom: x.effectiveFrom, effectiveTo: x.effectiveTo })),
    crumbs: [
      { name: t.home, path: href(locale) },
      { name: provider.name, path: providerPath },
      { name: p.name, path },
    ],
  })

  return (
    <>
      <JsonLd data={ld} />
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">{d.kicker}</div>
          <h1>{p.name}</h1>
          <p>{p.description}</p>
        </div>
        <Link className="v5-btn" href={providerPath}>
          {provider.name}
        </Link>
      </div>
      <dl className="v6-kv">
        {rows.map(([k, v], i) => (
          <div key={i}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="v5-two v5-block">
        <section>
          <h2>{d.sourcesAndTopics}</h2>
          {sourceRows}
          <div className="v5-topicchips">
            {topics.map((x) => (
              <Link key={x.id} className="v5-topicchip" href={href(locale, 'topic', x.slug)}>
                {x.name}
              </Link>
            ))}
          </div>
        </section>
        <section>
          <h2>{d.analyses}</h2>
          {analyses.map((a) => (
            <NewsRow key={a.id} article={a} locale={locale} t={t} />
          ))}
        </section>
      </div>
    </>
  )
}
