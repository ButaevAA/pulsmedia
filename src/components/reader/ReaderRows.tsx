import Link from 'next/link'

import { CoverImage } from '@/components/article/CoverImage'
import { SaveButton } from '@/components/article/SaveButton'
import { CardShare } from '@/components/article/ShareBar'
import { CardMeta, cardShareLabels, saveLabels, SITE } from '@/components/cards/StoryCard'
import { coverOf, sectionOf } from '@/lib/articles'
import { formatLabels, type ArticleDictionary } from '@/lib/dict-article'
import type { Locale } from '@/lib/i18n'
import { articleHref } from '@/lib/routes'
import type { Article } from '@/payload-types'

const pathOf = (a: Article, locale: Locale) => articleHref(locale, sectionOf(a)?.key, a.slug)
const genreOf = (a: Article, locale: Locale) => formatLabels[a.format ?? 'news']?.[locale] ?? ''

/** V26 saved(): .v5-saved-row — rasm, janr, sarlavha, p24 metadata, ulashish, saqlash tugmasi. */
export function SavedRow({ article: a, locale, t }: { article: Article; locale: Locale; t: ArticleDictionary }) {
  const id = String(a.id)
  const path = pathOf(a, locale)
  const cover = coverOf(a)
  return (
    <article className="v5-saved-row">
      <Link className="v5-card-art" href={path}>
        {cover ? (
          <>
            <CoverImage media={cover} alt={`${a.title} — ${t.aiIllustration}`} />
            {cover.isAIIllustration ? <span className="v6-ai">{t.aiIllustration}</span> : null}
          </>
        ) : null}
      </Link>
      <div>
        <div className="v5-genre">{genreOf(a, locale)}</div>
        <h2>
          <Link href={path}>{a.title}</Link>
        </h2>
        <CardMeta article={a} locale={locale} t={t} />
        <CardShare id={id} url={SITE + path} title={a.title ?? ''} labels={cardShareLabels(t)} end={false} />
      </div>
      <SaveButton id={id} small labels={saveLabels(t)} />
    </article>
  )
}

/** V26 newsrow(a) + p24Metadata: “Oxirgi tashrifdan beri” ro‘yxati. */
export function NewsRow({ article: a, locale, t }: { article: Article; locale: Locale; t: ArticleDictionary }) {
  const id = String(a.id)
  const path = pathOf(a, locale)
  return (
    <article className="v5-newsrow" data-card-id={id}>
      <div className="v5-genre">
        {sectionOf(a)?.name} · {genreOf(a, locale)}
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
