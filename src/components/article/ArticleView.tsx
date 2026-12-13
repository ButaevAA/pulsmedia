import Link from 'next/link'
import { Fragment } from 'react'

import { authorsOf, coverOf, getAuthorOthers, getLatestNews, getRecommendations, orgsOf, readingMinutesOf, sectionOf, topicsOf } from '@/lib/articles'
import { formatLabels, getArticleDictionary } from '@/lib/dict-article'
import { formatDate, publishedStamp } from '@/lib/format'
import { toIsoWithOffset, type Locale } from '@/lib/i18n'
import { promoSvg, promoText, CHANNEL_URL } from '@/lib/promo'
import { articleHref, href } from '@/lib/routes'
import { ReadMark } from '@/components/reader/ReadMark'
import { JsonLd } from '@/components/site/JsonLd'
import { articleGraph } from '@/lib/jsonld'
import { captionParts } from '@/lib/photo-credit'
import { getFounder, getSiteSettings } from '@/lib/seo'
import type { Article, Media } from '@/payload-types'

import { CoverImage } from './CoverImage'
import { lexicalChildren, renderNodes } from './RichText'
import { SaveButton } from './SaveButton'
import { ShareBar } from './ShareBar'
import { AuthorBox, NextReads, TelegramEnd, TopicTags, type Tag } from './StoryFooter'

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://pulsnotes.uz'

/**
 * Premium matn sahifada yopiladimi. Hozircha yo‘q: ArticleView premium materialning ham to‘liq matnini
 * hammaga ko‘rsatadi (to‘lov 1-bosqich doirasidan tashqarida). Yopish qo‘shilganda shu selektor berilsa
 * JSON-LD isAccessibleForFree=false + hasPart.cssSelector chiqaradi (T5).
 */
const PREMIUM_GATED_SELECTOR: string | null = null

function Photo({ media, alt, className }: { media: Media; alt: string; className: string }) {
  const caption = media.caption || null
  return (
    <figure className={`v6-photo p8-reading-photo ${className}`}>
      <CoverImage media={media} alt={alt} eager />
      {caption ? (
        <figcaption>
          {captionParts(caption, media.credit).map((p, i) =>
            p.href ? (
              <a key={i} href={p.href} rel="noopener license" target="_blank">
                {p.text}
              </a>
            ) : (
              <Fragment key={i}>{p.text}</Fragment>
            ),
          )}
        </figcaption>
      ) : null}
    </figure>
  )
}

/** V26 maqola sahifasi (p12/p18/p25 yakuniy DOM). */
export async function ArticleView({ article: a, locale }: { article: Article; locale: Locale }) {
  const t = getArticleDictionary(locale)
  const section = sectionOf(a)
  const sectionName = section?.name ?? ''
  const author = authorsOf(a)[0]
  const authorName = author?.name ?? t.editorialLabel
  const authorUrl = href(locale, 'authors', author?.slug ?? 'puls-tahririyati')
  const id = String(a.id)
  const url = SITE + articleHref(locale, section?.key, a.slug)
  const stamp = publishedStamp(a.publishedAt, locale, !!a.dateOnly)
  const cover = coverOf(a)
  const coverAlt = cover?.alt || a.title || ''
  const points = (a.keyPoints?.length ? a.keyPoints.map((k) => k.text) : [a.lead]).filter(Boolean) as string[]

  const recommendations = await getRecommendations(a, locale, {
    analysis: t.reasonAnalysis,
    explainer: t.reasonExplainer,
    organization: t.reasonOrganization,
    topic: t.reasonTopic,
  })
  const used = new Set([a.id, ...recommendations.map((r) => r.article.id)])
  const others = await getAuthorOthers(a, locale, used)
  others.forEach((x) => used.add(x.id))
  const latest = await getLatestNews(locale, a.id, used)
  const [settings, founder] = await Promise.all([getSiteSettings(locale), getFounder(locale)])
  const ld = articleGraph({
    article: a,
    locale,
    // Byline faqat birinchi muallifni ko‘rsatadi; JSON-LD author u bilan bir xil (PLAN.md 7.3).
    authors: author ? [author] : [],
    section,
    settings,
    founder,
    homeName: t.home,
    fallbackImage: settings?.defaultOgImage && typeof settings.defaultOgImage === 'object' ? settings.defaultOgImage : null,
    premiumSelector: PREMIUM_GATED_SELECTOR,
  })

  const tags: Tag[] = []
  if (section) tags.push({ name: sectionName, url: href(locale, section.key), kind: 'category', id: section.key })
  const orgs = orgsOf(a)
  for (const topic of topicsOf(a).filter((x) => x.name !== sectionName).slice(0, Math.max(0, 5 - orgs.length)))
    tags.push({ name: topic.name, url: href(locale, 'topic', topic.slug), kind: 'topic', id: topic.slug })
  for (const org of orgs) tags.push({ name: org.name, url: href(locale, 'organization', org.slug), kind: 'company', id: org.slug })
  const uniqueTags = tags.filter((x, i) => tags.findIndex((y) => y.name === x.name) === i).slice(0, 6)

  const body = lexicalChildren(a.body)
  const firstP = body.findIndex((n) => n.type === 'paragraph')
  const bodyNodes = renderNodes(body)
  const photo = cover ? (alt: string, cls: string) => <Photo media={cover} alt={alt} className={cls} /> : null
  const join = promoText(locale).join

  return (
    <>
      <JsonLd data={ld} />
      <div className="v5-read-layout p12-reading-layout">
        <article className="v5-read-column p12-article" data-article-id={id} data-language={locale}>
          <ReadMark id={id} rev={new Date(a.contentUpdatedAt || a.publishedAt || a.updatedAt).toISOString()} />
          <div className="v5-breadcrumb">
            <Link href={href(locale)}>{t.home}</Link>
            <span>/</span>
            {section ? <Link href={href(locale, section.key)}>{sectionName}</Link> : null}
          </div>
          <div className="v5-genre">
            {sectionName}
            {a.format ? ` · ${formatLabels[a.format]?.[locale] ?? ''}` : ''}
          </div>
          <h1 className="v5-read-title">{a.title}</h1>
          <p className="v5-read-deck">{a.lead}</p>
          <div className="v5-byline">
            <Link className="v5-avatar" href={authorUrl}>
              {authorName.slice(0, 1)}
            </Link>
            <div className="v5-byline-text">
              <Link className="v5-byline-name" href={authorUrl}>
                {authorName}
              </Link>
              <div>
                {stamp ? <time dateTime={stamp.dateTime}>{stamp.text}</time> : null} ·{' '}
                <span className="p12-read-time">{t.minutes(readingMinutesOf(a))}</span>
              </div>
            </div>
            <SaveButton id={id} labels={{ save: t.save, saved: t.saved, saveLabel: t.saveLabel, unsaveLabel: t.unsaveLabel, savedToast: t.savedToast, unsavedToast: t.unsavedToast }} />
          </div>
          <ShareBar
            id={id}
            url={url}
            title={a.title ?? ''}
            labels={{
              share: t.share,
              shareLabel: t.shareLabel,
              copy: t.copy,
              copyLabel: t.copyLabel,
              copiedToast: t.copiedToast,
              instagramLabel: t.instagramLabel,
              instagramToast: t.instagramToast,
              telegramLabel: t.telegramLabel,
            }}
          />
          <section className="p12-keypoints" aria-labelledby="p12-keypoints-title">
            <h2 id="p12-keypoints-title">{t.keyPoints}</h2>
            <ul>
              {points.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </section>
          <span hidden />
          {photo?.(coverAlt, 'p26-photo-desktop')}
          <div id="v6-body" className="v5-read-body" data-read-body="">
            {bodyNodes.map((node, i) =>
              i === firstP && photo ? (
                <Fragment key={i}>
                  {node}
                  {photo(coverAlt, 'p26-photo-mobile')}
                </Fragment>
              ) : (
                node
              ),
            )}
          </div>
          <div className="p18-story-footer">
            <TelegramEnd locale={locale} t={t} />
            <AuthorBox locale={locale} t={t} author={author} others={others} detailed={a.format !== 'news'} />
            <TopicTags t={t} tags={uniqueTags} />
            <NextReads locale={locale} t={t} items={recommendations} />
          </div>
        </article>
        <aside className="v5-read-sidebar">
          <div className="p25-right-slot" data-p25-slot="right">
            <a
              className="p25-banner p25-banner-rail"
              href={CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-channel=""
              data-p7-cta="article_rail"
              data-p25-placement="article_rail"
              aria-label={`${join} · @pulsnotes`}
              data-p7-placement="article_rail"
              dangerouslySetInnerHTML={{ __html: promoSvg('rail', locale) }}
            />
          </div>
          <section className="p12-sidebar-section">
            <h2>{t.latest}</h2>
            {latest.map((x) => {
              const d = x.publishedAt ? new Date(x.publishedAt) : null
              return (
                <article key={x.id} className="p12-sidebar-item">
                  <h3>
                    <Link href={articleHref(locale, sectionOf(x)?.key, x.slug)}>{x.title}</Link>
                  </h3>
                  {d ? <time dateTime={toIsoWithOffset(d).slice(0, 10)}>{formatDate(d, locale)}</time> : null}
                </article>
              )
            })}
          </section>
        </aside>
      </div>
    </>
  )
}
