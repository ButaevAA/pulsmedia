import type { Metadata } from 'next'
import { draftMode } from 'next/headers'

import { LivePreviewRefresh } from '@/components/site/LivePreviewRefresh'
import { NotFoundPage } from '@/components/site/NotFoundPage'

import { ArticleView } from '@/components/article/ArticleView'
import { getArticle, sectionOf } from '@/lib/articles'
import { defaultLocale, isLocale, type Locale } from '@/lib/i18n'
import { articleHref, keyForSegment, sectionKeyForSegment } from '@/lib/routes'
import * as authorView from '@/views/author'
import * as currencyView from '@/views/currency'
import * as datasetView from '@/views/dataset'
import * as digestView from '@/views/digest'
import * as organizationView from '@/views/organization'
import * as topicView from '@/views/topic'

type Params = Promise<{ lang: string; section: string; slug: string }>
type Search = Promise<Record<string, string | string[] | undefined>>

/** Maqoladan boshqa ikki bo‘lakli sahifalar: /{til}/mavzu/{slug}/, /{til}/authors/{slug}/. */
const VIEWS = { topic: topicView, authors: authorView, organization: organizationView, currency: currencyView, data: datasetView, digest: digestView } as const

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

export async function generateMetadata(props: { params: Params }): Promise<Metadata> {
  const v = await viewFor(props.params)
  if (v) return (await v.view.metadata(v.locale, v.slug)) ?? {}
  const data = await load(props.params)
  if (!data) return {}
  const { article: a, locale } = data
  const path = articleHref(locale, sectionOf(a)?.key, a.slug)
  return {
    title: a.seoTitle || a.title || undefined,
    description: a.seoDescription || a.lead || undefined,
    alternates: { canonical: path },
    robots: a.robots?.noindex ? { index: false } : undefined,
  }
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

