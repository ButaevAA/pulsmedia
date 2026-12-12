import type { Metadata } from 'next'
import { draftMode } from 'next/headers'

import { LivePreviewRefresh } from '@/components/site/LivePreviewRefresh'
import { NotFoundPage } from '@/components/site/NotFoundPage'

import { ArticleView } from '@/components/article/ArticleView'
import { authorsOf, coverOf, getArticle, payloadClient, sectionOf, topicsOf } from '@/lib/articles'
import { getDictionary } from '@/lib/dictionaries'
import { defaultLocale, isLocale, locales, type Locale } from '@/lib/i18n'
import { SITE } from '@/lib/jsonld'
import { articleHref, href, keyForSegment, sectionKeyForSegment } from '@/lib/routes'
import { hreflangs, notFoundMetadata, pageMetadata } from '@/lib/seo'
import type { Article, Media } from '@/payload-types'
import * as authorView from '@/views/author'
import * as currencyView from '@/views/currency'
import * as datasetView from '@/views/dataset'
import * as digestView from '@/views/digest'
import * as documentView from '@/views/document'
import * as organizationView from '@/views/organization'
import * as productView from '@/views/product'
import * as topicView from '@/views/topic'
import * as glossaryTermView from '@/views/glossary-term'

type Params = Promise<{ lang: string; section: string; slug: string }>
type Search = Promise<Record<string, string | string[] | undefined>>

/** Maqoladan boshqa ikki bo‘lakli sahifalar: /{til}/mavzu/{slug}/, /{til}/authors/{slug}/. */
const VIEWS = { topic: topicView, authors: authorView, organization: organizationView, currency: currencyView, data: datasetView, digest: digestView, product: productView, document: documentView, glossary: glossaryTermView } as const

async function viewFor(params: Params) {
  const { lang, section, slug } = await params
  if (!isLocale(lang)) return null
  const key = keyForSegment(lang, decodeURIComponent(section))
  const view = key && key in VIEWS ? VIEWS[key as keyof typeof VIEWS] : null
  return view ? { view, locale: lang as Locale, slug: decodeURIComponent(slug) } : null
}

export const revalidate = 1800
export const dynamicParams = true

export function generateStaticParams() {
  return []
}

async function load(params: Params) {
  const { lang, section, slug } = await params
  if (!isLocale(lang)) return null
  const key = sectionKeyForSegment(lang, decodeURIComponent(section))
  if (!key) return null
  const { isEnabled } = await draftMode()
  const article = await getArticle(lang, key, decodeURIComponent(slug), isEnabled)
  return article ? { article, locale: lang as Locale } : null
}

/** Har tildagi slug (hreflang uchun): faqat liveLocales dagi tillar ishlatiladi. */
async function slugsOf(a: Article, draft: boolean): Promise<Partial<Record<Locale, string>>> {
  const payload = await payloadClient()
  const all = await payload.findByID({ collection: 'articles', id: a.id, locale: 'all', depth: 0, draft }).catch(() => null)
  const slug = (all?.slug ?? {}) as unknown as Partial<Record<Locale, string>>
  return typeof slug === 'object' && slug ? slug : {}
}

const notFoundTitle = (lang: string) => getDictionary(isLocale(lang) ? lang : defaultLocale).notFound

export async function generateMetadata(props: { params: Params }): Promise<Metadata> {
  const v = await viewFor(props.params)
  if (v) return (await v.view.metadata(v.locale, v.slug)) ?? notFoundMetadata(notFoundTitle(v.locale))
  const data = await load(props.params)
  if (!data) return notFoundMetadata(notFoundTitle((await props.params).lang))
  const { article: a, locale } = data
  const section = sectionOf(a)
  const { isEnabled: draft } = await draftMode()
  const slugs = await slugsOf(a, draft)
  const live = (a.liveLocales ?? []).filter((l) => (locales as readonly string[]).includes(l))
  const published = a.publishedAt || a.firstPublishedAt
  const byline = authorsOf(a).slice(0, 1)
  return pageMetadata({
    locale,
    path: articleHref(locale, section?.key, a.slug),
    title: a.seoTitle || a.title,
    description: a.seoDescription || a.lead,
    ogTitle: a.ogTitle,
    ogDescription: a.ogDescription,
    languages: hreflangs((l) => (l === locale ? articleHref(l, section?.key, a.slug) : slugs[l] ? articleHref(l, section?.key, slugs[l]) : null), live),
    image: (a.ogImage && typeof a.ogImage === 'object' ? (a.ogImage as Media) : null) ?? coverOf(a),
    type: 'article',
    article: {
      publishedTime: published,
      modifiedTime: a.contentUpdatedAt || published,
      section: section?.name,
      authors: byline.map((x) => SITE + href(locale, 'authors', x.slug)),
      tags: topicsOf(a).map((x) => x.name).filter(Boolean),
    },
    noindex: !!a.robots?.noindex,
    nosnippet: !!a.robots?.nosnippet,
  })
}

export default async function ArticlePage(props: { params: Params; searchParams: Search }) {
  const v = await viewFor(props.params)
  if (v) {
    // Marshrut ISR (revalidate): searchParams o‘qilsa DYNAMIC_SERVER_USAGE xatosi chiqadi, shuning uchun bo‘sh.
    const out = await v.view.View({ locale: v.locale, slug: v.slug, searchParams: {} })
    if (!out) return <NotFoundPage locale={v.locale} />
    return out
  }
  const data = await load(props.params)
  if (!data) {
    const { lang } = await props.params
    return <NotFoundPage locale={isLocale(lang) ? lang : defaultLocale} />
  }
  const { isEnabled: draft } = await draftMode()
  return (
    <>
      {draft ? <LivePreviewRefresh /> : null}
      <ArticleView article={data.article} locale={data.locale} />
    </>
  )
}

