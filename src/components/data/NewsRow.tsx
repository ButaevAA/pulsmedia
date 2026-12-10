import Link from 'next/link'

import { SaveButton } from '@/components/article/SaveButton'
import { CardShare } from '@/components/article/ShareBar'
import { CardMeta, SITE, cardShareLabels, saveLabels } from '@/components/cards/StoryCard'
import { sectionOf } from '@/lib/articles'
import { formatLabels, type ArticleDictionary } from '@/lib/dict-article'
import type { Locale } from '@/lib/i18n'
import { articleHref } from '@/lib/routes'
import type { Article } from '@/payload-types'

/** V26 newsrow() + p24Metadata + p17 ulashish (Puls Data va valyuta sahifalaridagi material qatori). */
export function NewsRow({ article: a, locale, t }: { article: Article; locale: Locale; t: ArticleDictionary }) {
  const path = articleHref(locale, sectionOf(a)?.key, a.slug)
  return (
    <article className="v5-newsrow" data-card-id={String(a.id)}>
      <div className="v5-genre">
        {sectionOf(a)?.name} · {formatLabels[a.format ?? 'news']?.[locale] ?? ''}
      </div>
      <h3>
        <Link href={path}>{a.title}</Link>
      </h3>
      <div className="v5-newsrow-meta">
        <CardMeta article={a} locale={locale} t={t} />
        <div className="v5-actions">
          <SaveButton id={String(a.id)} small labels={saveLabels(t)} />
          <CardShare id={String(a.id)} url={SITE + path} title={a.title ?? ''} labels={cardShareLabels(t)} />
        </div>
      </div>
    </article>
  )
}
