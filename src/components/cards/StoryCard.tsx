import Link from 'next/link'

import { COVER_SIZES, CoverImage } from '@/components/article/CoverImage'
import { SaveButton } from '@/components/article/SaveButton'
import { CardShare } from '@/components/article/ShareBar'
import { authorsOf, coverOf, readingMinutesOf, sectionOf, topicsOf } from '@/lib/articles'
import { formatLabels, type ArticleDictionary } from '@/lib/dict-article'
import { publishedStamp } from '@/lib/format'
import type { Locale } from '@/lib/i18n'
import { articleHref, href } from '@/lib/routes'
import type { Article } from '@/payload-types'

export const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://pulsnotes.uz'

export const saveLabels = (t: ArticleDictionary) => ({ save: t.save, saved: t.saved, saveLabel: t.saveLabel, unsaveLabel: t.unsaveLabel, savedToast: t.savedToast, unsavedToast: t.unsavedToast })

export const cardShareLabels = (t: ArticleDictionary) => ({
  share: t.share,
  shareLabel: t.shareLabel,
  copy: t.copy,
  copyLabel: t.copyLabel,
  copiedToast: t.copiedToast,
  instagramLabel: t.instagramLabel,
  instagramToast: t.instagramToast,
  telegramLabel: t.telegramLabel,
  telegramShare: t.telegramShare,
  linkedinLabel: t.linkedinLabel,
  publicationLink: t.publicationLink,
})

/** V26 p24Metadata: muallif · sana · o‘qish vaqti. */
export function CardMeta({ article: a, locale, t }: { article: Article; locale: Locale; t: ArticleDictionary }) {
  const author = authorsOf(a)[0]
  const stamp = publishedStamp(a.publishedAt, locale, !!a.dateOnly)
  return (
    <div className="v5-metadata p24-metadata">
      <Link className="p24-meta-author" href={href(locale, 'authors', author?.slug ?? 'puls-tahririyati')}>
        {author?.name ?? t.editorialLabel}
      </Link>
      <span className="p24-meta-details">
        {stamp ? <time dateTime={stamp.dateTime}>{stamp.text}</time> : null}
        <span className="p24-meta-separator" aria-hidden="true">
          ·
        </span>
        <span className="p24-meta-reading">{t.minutes(readingMinutesOf(a))}</span>
      </span>
    </div>
  )
}

/** V26 card(a) + p24Metadata: ro‘yxat sahifalaridagi material kartasi. */
export function StoryCard({ article: a, locale, t, eager = false }: { article: Article; locale: Locale; t: ArticleDictionary; eager?: boolean }) {
  const id = String(a.id)
  const path = articleHref(locale, sectionOf(a)?.key, a.slug)
  const cover = coverOf(a)
  const topic = topicsOf(a)[0]
  return (
    <article className="v5-card" data-card-id={id}>
      <Link className="v5-card-art" href={path} aria-label={a.title ?? ''}>
        {cover ? (
          <>
            <CoverImage media={cover} alt={`${a.title} — ${t.aiIllustration}`} eager={eager} sizes={COVER_SIZES.card} />
            {cover.isAIIllustration ? <span className="v6-ai">{t.aiIllustration}</span> : null}
          </>
        ) : null}
      </Link>
      <div>
        <div className="v5-genre">
          {' '}
          {formatLabels[a.format ?? 'news']?.[locale]}
          {a.isPremium ? ' · PREMIUM' : ''}
        </div>
        <h3>
          <Link href={path}>{a.title}</Link>
        </h3>
        <p>{a.lead}</p>
        <CardMeta article={a} locale={locale} t={t} />
        <div className="v5-card-bottom">
          {topic ? (
            <Link className="v5-link" href={href(locale, 'topic', topic.slug)}>
              {topic.name}
            </Link>
          ) : (
            <span />
          )}
          <div className="v5-actions">
            <SaveButton id={id} small labels={saveLabels(t)} />
            <CardShare id={id} url={SITE + path} title={a.title ?? ''} labels={cardShareLabels(t)} />
          </div>
        </div>
      </div>
    </article>
  )
}
