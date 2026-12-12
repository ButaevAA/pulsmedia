import type { Metadata } from 'next'
import Link from 'next/link'

import { CoverImage } from '@/components/article/CoverImage'
import { StoryCard } from '@/components/cards/StoryCard'
import { FollowButton } from '@/components/home/FollowButton'
import { SectionPromo } from '@/components/promo/SectionPromo'
import { JsonLd } from '@/components/site/JsonLd'
import { coverOf, payloadClient, readingMinutesOf, sectionOf } from '@/lib/articles'
import { getArticleDictionary, type ArticleDictionary } from '@/lib/dict-article'
import { getHomeDictionary } from '@/lib/dict-home'
import { getTopicsDictionary } from '@/lib/dict-topics'
import { formatDate } from '@/lib/format'
import { locales, type Locale } from '@/lib/i18n'
import { collectionGraph } from '@/lib/jsonld'
import { articleHref, href } from '@/lib/routes'
import { getSiteSettings, hreflangs, pageMetadata, templateTitle } from '@/lib/seo'
import { getTopicBySlug, getTopicHub } from '@/lib/topics'
import type { Article, Topic } from '@/payload-types'

import type { SlugViewProps } from './types'

/** Mavzu dossyesi (V26 #/topic/:id → p18Hub). */
export async function metadata(locale: Locale, slug: string): Promise<Metadata | null> {
  const topic = await getTopicBySlug(locale, slug)
  if (!topic) return null
  const [settings, slugs] = await Promise.all([getSiteSettings(locale), topicSlugs(topic)])
  return pageMetadata({
    locale,
    path: href(locale, 'topic', topic.slug),
    title: topic.seoTitle || templateTitle(settings?.topicTitleTemplate, topic.name),
    description: topic.seoDescription || topic.description || topic.dossierSummary,
    languages: hreflangs((l) => (slugs[l] ? href(l, 'topic', slugs[l]) : null)),
  })
}

/** Mavzuning har tildagi slugi (nomi o‘sha tilda kiritilgan bo‘lsa). */
async function topicSlugs(topic: Topic): Promise<Partial<Record<Locale, string>>> {
  const payload = await payloadClient()
  const all = await payload.findByID({ collection: 'topics', id: topic.id, locale: 'all', depth: 0 }).catch(() => null)
  const slug = (all?.slug ?? {}) as unknown as Partial<Record<Locale, string>>
  const name = (all?.name ?? {}) as unknown as Partial<Record<Locale, string>>
  return Object.fromEntries(locales.filter((l) => slug[l] && name[l]).map((l) => [l, slug[l]]))
}

const fullDate = (a: Article, locale: Locale) => (a.publishedAt ? formatDate(new Date(a.publishedAt), locale) : '')

/** V26 p18HubCard. */
function HubCard({ article: a, reason, locale, t }: { article: Article; reason: string; locale: Locale; t: ArticleDictionary }) {
  const url = articleHref(locale, sectionOf(a)?.key, a.slug)
  const cover = coverOf(a)
  return (
    <article className="p18-hub-story">
      <div>
        <span className="p18-hub-label">{reason}</span>
        <h2>
          <Link href={url}>{a.title}</Link>
        </h2>
        <p>{a.lead}</p>
        <span className="p18-next-meta">
          {fullDate(a, locale)} · {t.minutes(readingMinutesOf(a))}
        </span>
      </div>
      <Link className="p18-hub-image" href={url} tabIndex={-1} aria-hidden="true">
        {cover ? (
          <>
            <CoverImage media={cover} alt={`${a.title} — ${t.aiIllustration}`} />
            {cover.isAIIllustration ? <span className="v6-ai">{t.aiIllustration}</span> : null}
          </>
        ) : null}
      </Link>
    </article>
  )
}

export async function View({ locale, slug }: SlugViewProps) {
  const topic = await getTopicBySlug(locale, slug)
  if (!topic) return null
  const d = getTopicsDictionary(locale)
  const t = getArticleDictionary(locale)
  const h = getHomeDictionary(locale)
  const { articles, organizations } = await getTopicHub(locale, topic)
  const latest = articles[0]
  const rest = articles.filter((a) => a.id !== latest?.id)
  const guides = rest.filter((a) => a.format !== 'news').slice(0, 3)
  const news = rest.filter((a) => a.format === 'news')
  const ld = collectionGraph({
    locale,
    path: href(locale, 'topic', topic.slug),
    name: topic.name,
    description: topic.description || topic.dossierSummary || undefined,
    crumbs: [
      { name: t.home, path: href(locale) },
      { name: getTopicsDictionary(locale).indexTitle, path: href(locale, 'topics') },
      { name: topic.name, path: href(locale, 'topic', topic.slug) },
    ],
    items: articles.map((a) => ({ url: articleHref(locale, sectionOf(a)?.key, a.slug), name: a.title })),
  })
  return (
    <>
      <JsonLd data={ld} />
      <div className="p18-hub">
        <header className="p18-hub-head">
          <div className="v5-kicker">{d.dossierKicker}</div>
          <h1>{topic.name}</h1>
          <p>{topic.description || topic.dossierSummary || ''}</p>
          {topic.followable === false ? null : <FollowButton type="topic" id={String(topic.id)} labels={h} />}
        </header>
        <SectionPromo placement="topic_partner" locale={locale} />
        {organizations.length ? (
          <nav className="p18-tags p18-hub-tags" aria-label={d.orgsLabel}>
            {organizations.map((o) => (
              <Link key={o.id} className="p18-tag" href={href(locale, 'organization', o.slug)}>
                {o.name}
              </Link>
            ))}
          </nav>
        ) : null}
        {latest ? (
          <section className="p18-hub-latest" aria-label={d.latestLabel}>
            <HubCard article={latest} reason={d.latestReason} locale={locale} t={t} />
          </section>
        ) : null}
        {guides.length ? (
          <section className="p18-hub-section">
            <h2>{d.guidesTitle}</h2>
            <div className="v5-cards">
              {guides.map((a) => (
                <StoryCard key={a.id} article={a} locale={locale} t={t} />
              ))}
            </div>
          </section>
        ) : null}
        {news.length ? (
          <section className="p18-hub-section">
            <h2>{d.newsTitle}</h2>
            <div className="p18-hub-timeline">
              {news.map((a) => (
                <article key={a.id}>
                  <time>{fullDate(a, locale)}</time>
                  <h3>
                    <Link href={articleHref(locale, sectionOf(a)?.key, a.slug)}>{a.title}</Link>
                  </h3>
                  <p>{a.lead}</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}
        {!articles.length ? (
          <div className="v5-empty">
            <strong>{d.emptyTitle}</strong>
            {d.emptyText}
            <div className="v5-space">
              <Link className="v5-btn" href={href(locale, 'topics')}>
                {d.allTopics}
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </>
  )
}
