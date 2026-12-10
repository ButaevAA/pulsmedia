import type { Metadata } from 'next'
import { draftMode } from 'next/headers'

import { LivePreviewRefresh } from '@/components/site/LivePreviewRefresh'
import { notFound } from 'next/navigation'

import { ArticleView } from '@/components/article/ArticleView'
import { getArticle, sectionOf } from '@/lib/articles'
import { isLocale, type Locale } from '@/lib/i18n'
import { articleHref, sectionKeyForSegment } from '@/lib/routes'

type Params = Promise<{ lang: string; section: string; slug: string }>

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

export default async function ArticlePage(props: { params: Params }) {
  const data = await load(props.params)
  if (!data) notFound()
  const { isEnabled: draft } = await draftMode()
  return (
    <>
      {draft ? <LivePreviewRefresh /> : null}
      <ArticleView article={data.article} locale={data.locale} />
    </>
  )
}

