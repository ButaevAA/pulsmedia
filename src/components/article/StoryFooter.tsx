import Link from 'next/link'

import { Icon } from '@/components/Icon'
import type { Rec } from '@/lib/articles'
import { coverOf, readingMinutesOf, sectionOf } from '@/lib/articles'
import { formatLabels, type ArticleDictionary } from '@/lib/dict-article'
import type { Locale } from '@/lib/i18n'
import { CHANNEL_URL, PHONE_ASSET, PHONE_ASSET_522, plane, promoText } from '@/lib/promo'
import { articleHref, href } from '@/lib/routes'
import type { Article, Author } from '@/payload-types'

import { COVER_SIZES, CoverImage } from './CoverImage'

/** V26 inlinePlane(): Telegram qog‘oz samolyoti. */
export function Plane({ size, color }: { size: number; color: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: plane(0, 0, 24, color) }} />
}

const p18 = (kind: string, target: string, block: string) => ({ 'data-p18-action': kind, 'data-p18-target': target, 'data-p18-block': block })

/** V25/V26 P25 end(): maqola oxiridagi Telegram bloki. */
export function TelegramEnd({ locale, t, home = false }: { locale: Locale; t: ArticleDictionary; home?: boolean }) {
  const c = promoText(locale)
  const placement = home ? 'home_community' : 'article_end'
  return (
    <section className={home ? 'p25-end p25-end-home' : 'p25-end'} data-p7-cta={placement} data-p18-measure="telegram" aria-label={t.telegramSection}>
      <div className="p25-end-kicker">
        <Plane size={19} color="#0274b6" />
        <span>puls. · Telegram</span>
      </div>
      <h2>{c.end}</h2>
      <p>{c.desc}</p>
      <img
        className="p25-end-phone"
        src={PHONE_ASSET}
        srcSet={`${PHONE_ASSET_522} 522w, ${PHONE_ASSET} 960w`}
        sizes="(max-width: 760px) 150px, 260px"
        alt={t.phoneAlt}
        width={960}
        height={640}
        loading="lazy"
        decoding="async"
      />
      <a className="p25-end-join" href={CHANNEL_URL} target="_blank" rel="noopener noreferrer" data-channel="" data-p25-placement={placement} {...(home ? { 'data-p7-placement': placement } : {})}>
        <Plane size={20} color="#fff" />
        <span>{c.join}</span>
      </a>
    </section>
  )
}

/** V26 p18Author. */
export function AuthorBox({ locale, t, author, others, detailed }: { locale: Locale; t: ArticleDictionary; author: Author | undefined; others: Article[]; detailed: boolean }) {
  const editorial = !author || author.kind === 'organization'
  const name = author?.name ?? t.editorialLabel
  const slug = author?.slug ?? 'puls-tahririyati'
  const url = href(locale, 'authors', slug)
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  const linkedin = !editorial ? author?.links?.find((l) => /linkedin\.com/i.test(l.url)) : undefined
  return (
    <section className={`p18-author${detailed ? ' p18-author-detailed' : ''}`} data-p18-measure="author" aria-label={t.authorSection}>
      <div className="p18-author-heading">
        <Link className="p18-author-avatar" href={url} aria-label={t.profile(name)} {...p18('author_click', slug, 'author')}>
          {editorial ? 'p.' : initials}
        </Link>
        <div>
          <span className="p18-author-label">{editorial ? t.editorialLabel : t.authorLabel}</span>
          <h2>
            <Link href={url} {...p18('author_click', slug, 'author')}>
              {name}
            </Link>
          </h2>
          <p>{editorial ? t.editorialBio : (author?.shortBio ?? author?.role ?? '')}</p>
        </div>
      </div>
      <div className="p18-author-links">
        <Link href={url} {...p18('author_click', slug, 'author')}>
          {editorial ? t.editorialMore : t.authorMore}
        </Link>
        {linkedin ? (
          <a href={linkedin.url} target="_blank" rel="noopener noreferrer" aria-label={t.linkedinProfile(name)} {...p18('author_social', 'linkedin', 'author')}>
            <Icon name="linkedin" />
            LinkedIn
          </a>
        ) : null}
        <a href={CHANNEL_URL} target="_blank" rel="noopener noreferrer" {...p18('author_social', 'telegram', 'author')}>
          <Icon name="send" />
          @pulsnotes
        </a>
      </div>
      {others.length ? (
        <div className="p18-author-more">
          <span>{editorial ? t.editorialAlso : t.authorAlso}</span>
          {others.map((x) => (
            <Link key={x.id} href={articleHref(locale, sectionOf(x)?.key, x.slug)} {...p18('author_read', String(x.id), 'author')}>
              {x.title}
            </Link>
          ))}
        </div>
      ) : null}
    </section>
  )
}

export type Tag = { name: string; url: string; kind: 'category' | 'topic' | 'company'; id: string }

/** V26 p18Tags: bo‘lim + mavzular + tashkilotlar, takrorlarsiz, ko‘pi bilan 6 ta. */
export function TopicTags({ t, tags }: { t: ArticleDictionary; tags: Tag[] }) {
  return (
    <section className="p18-topics" data-p18-measure="topics" aria-labelledby="p18-topics-title">
      <h2 id="p18-topics-title">{t.topicsTitle}</h2>
      <nav className="p18-tags" aria-label={t.topicsLabel}>
        {tags.map((tag) => (
          <Link key={`${tag.kind}:${tag.id}`} className="p18-tag" href={tag.url} {...p18('tag_click', `${tag.kind}:${tag.id}`, 'topics')}>
            {tag.name}
          </Link>
        ))}
      </nav>
    </section>
  )
}

/** V26 p18Related. */
export function NextReads({ locale, t, items }: { locale: Locale; t: ArticleDictionary; items: Rec[] }) {
  if (!items.length) return null
  return (
    <section className="p18-next p12-related" data-p18-measure="next_read" aria-labelledby="p18-next-title">
      <div className="p18-section-heading">
        <h2 id="p18-next-title">{t.nextTitle}</h2>
        <span>{t.nextSub}</span>
      </div>
      <div className="p18-next-grid">
        {items.map(({ article: x, reason }, i) => {
          const url = articleHref(locale, sectionOf(x)?.key, x.slug)
          const cover = coverOf(x)
          const id = String(x.id)
          return (
            <article key={x.id} className={`p18-next-card${i ? '' : ' p18-next-primary'}`} data-card-id={id}>
              <Link className="p18-next-image" href={url} tabIndex={-1} aria-hidden="true" {...p18('next_read', id, 'next_read')}>
                {cover ? (
                  <>
                    <CoverImage media={cover} alt={`${x.title} — ${t.aiIllustration}`} sizes={COVER_SIZES.wideCard} />
                    {cover.isAIIllustration ? <span className="v6-ai">{t.aiIllustration}</span> : null}
                  </>
                ) : null}
              </Link>
              <div className="p18-next-copy">
                <span className="p18-next-reason">{reason}</span>
                <h3>
                  <Link href={url} {...p18('next_read', id, 'next_read')}>
                    {x.title}
                  </Link>
                </h3>
                {i ? null : <p>{x.lead}</p>}
                <div className="p18-next-meta">
                  {formatLabels[x.format ?? 'news']?.[locale]} · {t.minutes(readingMinutesOf(x))}
                  {x.isPremium ? ` · ${t.premium}` : ''}
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

