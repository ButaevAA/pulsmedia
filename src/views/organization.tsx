import type { Metadata } from 'next'
import Link from 'next/link'
import { cache } from 'react'

import { lexicalChildren, renderNodes } from '@/components/article/RichText'
import { SaveButton } from '@/components/article/SaveButton'
import { CardShare } from '@/components/article/ShareBar'
import { CardMeta, SITE, StoryCard, cardShareLabels, saveLabels } from '@/components/cards/StoryCard'
import { FollowButton } from '@/components/home/FollowButton'
import { JsonLd } from '@/components/site/JsonLd'
import { EntityFacts, entityFactRows, relatedOrgIds, type OrgNames } from '@/components/org/EntityFacts'
import { OrgTabs, type OrgTab } from '@/components/org/OrgTabs'
import { isLiveIn, payloadClient, sectionOf } from '@/lib/articles'
import { formatLabels, getArticleDictionary, type ArticleDictionary } from '@/lib/dict-article'
import { getHomeDictionary } from '@/lib/dict-home'
import { getOrgDictionary } from '@/lib/dict-org'
import { productTypeLabel } from '@/lib/dict-product'
import { docStatusLabel, primaryDate } from '@/lib/regulations'
import { getOrganizationRegulations } from '@/lib/regulations-data'
import { formatDate, publishedStamp } from '@/lib/format'
import { locales, type Locale } from '@/lib/i18n'
import { collectionGraph, entityOrganizationNode, entityOrgId } from '@/lib/jsonld'
import { getProviderProducts } from '@/lib/products-data'
import { articleHref, href } from '@/lib/routes'
import { getSiteSettings, hreflangs, pageMetadata, templateTitle } from '@/lib/seo'
import type { Article, Organization, Topic } from '@/payload-types'

import type { SlugViewProps } from './types'

/** Tashkilot sahifasidagi materiallar chegarasi (V26 da hammasi; xavfsiz yuqori chegara). */
const MAX_ITEMS = 100

const rel = <T,>(x: unknown) => (x && typeof x === 'object' ? (x as T) : null)

/**
 * Tashkilot shu tilda. Nom — atoqli ot: shu tilda kiritilmagan bo‘lsa o‘zbekchasi olinadi
 * (tavsif va boshqa matnlar boshqa tildan to‘ldirilmaydi).
 */
const getOrganization = cache(async (locale: Locale, slug: string) => {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'organizations', locale, depth: 2, limit: 1, where: { slug: { equals: slug } } })
  const org = res.docs[0]
  if (!org) return null
  if (!org.name && locale !== 'uz') {
    const uz = await payload.findByID({ collection: 'organizations', id: org.id, locale: 'uz', depth: 0 })
    if (!uz.name) return null
    return { ...org, name: uz.name }
  }
  return org.name ? org : null
})

/** Bog‘langan tashkilotlar nomi shu tilda bo‘lmasa — o‘zbekchasi (nom atoqli ot; sahifa nomi bilan bir xil qoida). */
const getOrgNames = cache(async (ids: string): Promise<OrgNames> => {
  const list = ids ? ids.split(',').map(Number) : []
  if (!list.length) return new Map()
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'organizations', locale: 'uz', depth: 0, limit: list.length, where: { id: { in: list } }, select: { name: true, slug: true } })
  return new Map(res.docs.map((x) => [x.id, { id: x.id, slug: x.slug, name: x.name }]))
})

/** V26 A.filter(a => a.entity === id).sort(yangisi birinchi): shu tilda nashr qilingan, tashkilotga bog‘langan materiallar. */
const getOrganizationArticles = cache(async (locale: Locale, orgId: number) => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 1,
    limit: MAX_ITEMS,
    sort: ['-publishedAt', 'id'],
    where: { and: [{ _status: { equals: 'published' } }, { liveLocales: { in: [locale] } }, { organizations: { in: [orgId] } }] },
  })
  return res.docs.filter((a) => isLiveIn(a, locale))
})

const pathOf = (a: Article, locale: Locale) => articleHref(locale, sectionOf(a)?.key, a.slug)
const day = (value: string | null | undefined, locale: Locale) => (value ? formatDate(new Date(value), locale) : '')

function organizationJsonLd(o: Organization, locale: Locale, articles: Article[]) {
  return collectionGraph({
    locale,
    path: href(locale, 'organization', o.slug),
    name: o.name,
    description: o.description || undefined,
    crumbs: [
      { name: getArticleDictionary(locale).home, path: href(locale) },
      { name: o.name, path: href(locale, 'organization', o.slug) },
    ],
    about: entityOrgId(o.slug),
    items: articles.map((a) => ({ url: pathOf(a, locale), name: a.title })),
    // Bilimlar bazasi: tur, yuridik nom, identifikatorlar, bosh/sho‘ba tashkilotlar (src/lib/jsonld.ts).
    extra: [entityOrganizationNode(o)],
  })
}

/** V26 rowLink(title, desc, url, tag). Havola bo‘lmasa sarlavha oddiy matn. */
export function RowLink({ title, desc, url, tag, external = false }: { title: string; desc?: string | null; url?: string | null; tag?: string | null; external?: boolean }) {
  return (
    <article className="v6-result">
      {tag ? <span className="v5-genre">{tag}</span> : null}
      <h3>
        {url ? (
          external ? (
            <a href={url} target="_blank" rel="noopener noreferrer">
              {title}
            </a>
          ) : (
            <Link href={url}>{title}</Link>
          )
        ) : (
          title
        )}
      </h3>
      <p>{desc}</p>
    </article>
  )
}

/** V26 newsrow(a) + p24Metadata. */
export function NewsRow({ article: a, locale, t }: { article: Article; locale: Locale; t: ArticleDictionary }) {
  const path = pathOf(a, locale)
  const id = String(a.id)
  return (
    <article className="v5-newsrow" data-card-id={id}>
      <div className="v5-genre">
        {sectionOf(a)?.name} · {formatLabels[a.format ?? 'news']?.[locale] ?? ''}
      </div>
      <h3>
        <Link href={path}>{a.title}</Link>
      </h3>
      <div className="v5-newsrow-meta">
        <CardMeta article={a} locale={locale} t={t} />
        <div className="v5-actions">
          <SaveButton id={id} small labels={saveLabels(t)} />
          <CardShare id={id} url={SITE + path} title={a.title ?? ''} labels={cardShareLabels(t)} />
        </div>
      </div>
    </article>
  )
}

export async function metadata(locale: Locale, slug: string): Promise<Metadata | null> {
  const o = await getOrganization(locale, slug)
  if (!o) return null
  const d = getOrgDictionary(locale)
  const path = href(locale, 'organization', o.slug)
  // hreflang: faqat nomi shu tilda kiritilgan variantlar (nom boshqa tildan olingan sahifa tarjima hisoblanmaydi).
  const payload = await payloadClient()
  const all = await payload.findByID({ collection: 'organizations', id: o.id, locale: 'all', depth: 0 })
  const names = (all.name ?? {}) as unknown as Partial<Record<Locale, string>>
  const ready = locales.filter((l) => names[l])
  const settings = await getSiteSettings(locale)
  return pageMetadata({
    locale,
    path,
    // PLAN.md 11: tashkilot sahifasi sarlavhasi shablondan (“Kapitalbank yangiliklari | puls.”).
    title: o.seoTitle || (settings?.organizationTitleTemplate ? templateTitle(settings.organizationTitleTemplate, o.name) : d.seoTitle(o.name)),
    description: o.seoDescription || o.description,
    languages: hreflangs((l) => href(l, 'organization', o.slug), ready),
    ogTitle: o.name,
    noindex: !names[locale],
  })
}

/** Tashkilot sahifasi (V26 #/bank/:id, yakuniy bank() + p-yamoqlari). */
export async function View({ locale, slug }: SlugViewProps) {
  const o = await getOrganization(locale, slug)
  if (!o) return null
  const d = getOrgDictionary(locale)
  const t = getArticleDictionary(locale)
  const h = getHomeDictionary(locale)
  const items = await getOrganizationArticles(locale, o.id)
  const topics = (o.topics ?? []).map((x) => rel<Topic>(x)).filter((x): x is Topic => !!x?.name && !!x.slug)
  // Mahsulotlar: “Moliyaviy mahsulotlar” kolleksiyasidan (V26 productLink → mahsulot sahifasi);
  // tashkilotda kolleksiyada nashr qilingan mahsulot bo‘lmasa — eski Organizations.products[].
  const collectionProducts = await getProviderProducts(locale, o.id)
  const datasets = (o.datasets ?? []).filter((x) => x.name)
  const documents = (o.documents ?? []).filter((x) => x.title)
  const profileNodes = lexicalChildren(o.profile)
  const factRows = entityFactRows(o, locale, await getOrgNames(relatedOrgIds(o).join(',')))

  const productRows = collectionProducts.length
    ? collectionProducts
        .filter((p) => p.name)
        .map((p) => <RowLink key={`fp-${p.id}`} title={p.name} desc={p.description} url={href(locale, 'product', p.slug)} tag={p.categoryLabel || productTypeLabel(locale, p.productType)} />)
    : (o.products ?? [])
        .filter((p) => p.name)
        .map((p) => {
          const article = rel<Article>(p.article)
          const url = article?.slug && isLiveIn(article, locale) ? pathOf(article, locale) : p.url || null
          return <RowLink key={p.id} title={p.name} desc={p.description} url={url} tag={p.category} external={!article && !!p.url} />
        })
  const datasetRows = datasets.map((x) => (
    <RowLink
      key={x.id}
      title={x.name}
      desc={x.meta}
      url={x.datasetKey ? `${href(locale, 'data')}?${new URLSearchParams({ dataset: x.datasetKey, entities: o.slug })}` : href(locale, 'data')}
      tag={d.dataTag}
    />
  ))
  // Hujjatlar “Hujjatlar va regulyatsiya” kolleksiyasidan (tashkilot chiqargan yoki unga tegishli); bo‘lmasa eski massiv (zaxira).
  const regulations = await getOrganizationRegulations(locale, o.id)
  const documentRows = regulations.length
    ? regulations.map((x) => (
        <RowLink
          key={`r${x.id}`}
          title={x.title}
          desc={[day(primaryDate(x), locale), x.statusText || docStatusLabel(x.status, locale)].filter(Boolean).join(' · ')}
          url={href(locale, 'document', x.slug)}
          tag={d.documentTag}
        />
      ))
    : documents.map((x) => (
        <RowLink key={x.id} title={x.title} desc={[day(x.date, locale), x.status].filter(Boolean).join(' · ')} url={x.url} tag={d.documentTag} external />
      ))

  const overview = (
    <>
      <div className="v5-two">
        <section className="v5-panel">
          <h2>{d.profile}</h2>
          {o.description ? <p>{o.description}</p> : null}
          {profileNodes.length ? <div className="v5-read-body">{renderNodes(profileNodes)}</div> : null}
          <dl className="v6-kv">
            <div>
              <dt>{d.orgType}</dt>
              <dd>{d.types[o.type] ?? o.type}</dd>
            </div>
            <div>
              <dt>{d.status}</dt>
              <dd>{o.status || d.statusDefault}</dd>
            </div>
            <EntityFacts rows={factRows} />
            {o.website ? (
              <div>
                <dt>{d.website}</dt>
                <dd>
                  <a href={o.website} target="_blank" rel="noopener noreferrer">
                    {o.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                  </a>
                </dd>
              </div>
            ) : null}
            <div>
              <dt>{d.updated}</dt>
              <dd>{day(o.profileUpdatedAt || o.updatedAt, locale)}</dd>
            </div>
          </dl>
          {topics.length ? (
            <div className="v5-topicchips">
              {topics.map((x) => (
                <Link key={x.id} className="v5-topicchip" href={href(locale, 'topic', x.slug)}>
                  {x.name}
                </Link>
              ))}
            </div>
          ) : null}
        </section>
        {productRows.length || datasetRows.length ? (
          <section>
            {productRows.length ? (
              <>
                <h2>{d.products}</h2>
                {productRows}
              </>
            ) : null}
            {datasetRows.length ? (
              <>
                <h2 className={productRows.length ? 'v6-space' : undefined}>{d.figures}</h2>
                {datasetRows}
              </>
            ) : null}
          </section>
        ) : null}
      </div>
      <section className="v5-block">
        <h2>{d.latest}</h2>
        {items.length ? items.slice(0, 3).map((a) => <NewsRow key={a.id} article={a} locale={locale} t={t} />) : <p className="v5-sub">{d.noArticles}</p>}
      </section>
    </>
  )

  // V26 timeline(items.slice(0, 6)): eski → yangi.
  const changes = [...items.slice(0, 6)].reverse()
  const candidates: (OrgTab | null)[] = [
    { key: 'overview', label: d.tabs.overview, panel: overview },
    items.length
      ? {
          key: 'news',
          label: d.tabs.news,
          panel: (
            <div className="v5-cards">
              {items.map((a) => (
                <StoryCard key={a.id} article={a} locale={locale} t={t} />
              ))}
            </div>
          ),
        }
      : null,
    productRows.length ? { key: 'products', label: d.tabs.products, panel: productRows } : null,
    datasetRows.length
      ? {
          key: 'data',
          label: d.tabs.data,
          panel: (
            <>
              {datasetRows}
              <p className="v5-sub v6-space">{d.dataNote}</p>
            </>
          ),
        }
      : null,
    documentRows.length ? { key: 'documents', label: d.tabs.documents, panel: documentRows } : null,
    changes.length
      ? {
          key: 'changes',
          label: d.tabs.changes,
          panel: (
            <div className="v5-timeline">
              {changes.map((a, i) => {
                const stamp = publishedStamp(a.publishedAt, locale, !!a.dateOnly)
                return (
                  <article key={a.id} className="v5-timeline-item">
                    <time dateTime={stamp?.dateTime}>
                      {i === 0 ? d.timelineFirst : d.timelineNext} · {stamp?.text}
                    </time>
                    <h3>
                      <Link href={pathOf(a, locale)}>{a.title}</Link>
                    </h3>
                    <p>{a.lead}</p>
                  </article>
                )
              })}
            </div>
          ),
        }
      : null,
  ]
  const tabs = candidates.filter((x): x is OrgTab => !!x)

  const ld = organizationJsonLd(o, locale, items)
  return (
    <>
      <JsonLd data={ld} />
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">{d.kicker}</div>
          <h1>{o.name}</h1>
          <p>{o.description}</p>
        </div>
        <FollowButton type="organization" id={String(o.id)} labels={h} />
      </div>
      <OrgTabs label={d.tabsLabel} tabs={tabs} />
    </>
  )
}
