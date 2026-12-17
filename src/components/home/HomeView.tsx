import Link from 'next/link'
import { Fragment } from 'react'

import { COVER_SIZES, CoverImage } from '@/components/article/CoverImage'
import { SaveButton } from '@/components/article/SaveButton'
import { CardShare } from '@/components/article/ShareBar'
import { TelegramEnd } from '@/components/article/StoryFooter'
import { CardMeta, SITE, StoryCard, cardShareLabels, saveLabels } from '@/components/cards/StoryCard'
import { Icon } from '@/components/Icon'
import { Banner } from '@/components/promo/Banner'
import { coverOf, sectionOf } from '@/lib/articles'
import { formatLabels, getArticleDictionary, type ArticleDictionary } from '@/lib/dict-article'
import { getHomeDictionary, type HomeDictionary } from '@/lib/dict-home'
import { publishedStamp } from '@/lib/format'
import type { HomeData } from '@/lib/home'
import type { Locale } from '@/lib/i18n'
import { CHANNEL_URL, promoText } from '@/lib/promo'
import { articleHref, href } from '@/lib/routes'
import type { Article, Media, Topic } from '@/payload-types'

import { FollowButton } from './FollowButton'
import { NewsletterForm } from './NewsletterForm'
import { PulsDataChart } from './PulsDataChart'

/** Ekranda ko‘rinmaydigan, ekran o‘quvchi va qidiruv uchun matn (CSS’siz, V26 piksellariga ta’sir qilmaydi). */
const SR_ONLY = { position: 'absolute', width: 1, height: 1, margin: -1, padding: 0, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap', border: 0 } as const

type Ctx = { locale: Locale; t: ArticleDictionary; h: HomeDictionary }

const pathOf = (a: Article, locale: Locale) => articleHref(locale, sectionOf(a)?.key, a.slug)
const genreOf = (a: Article, locale: Locale) => formatLabels[a.format ?? 'news']?.[locale] ?? ''

/** V26 home() — barcha p7/p8/p14/p25 qatlamlaridan keyingi yakuniy DOM. */
export function HomeView({ locale, data, today }: { locale: Locale; data: HomeData; today: string }) {
  const ctx: Ctx = { locale, t: getArticleDictionary(locale), h: getHomeDictionary(locale) }
  const { h } = ctx
  const date = publishedStamp(today, locale, true)?.text
  return (
    <>
      <div className="v5-homehead">
        <span className="v5-kicker">{h.dayCenter}</span>
        <span className="v5-tiny">{date}</span>
      </div>
      <div className="v5-hero-grid">
        {data.lead ? (
          <Lead ctx={ctx} a={data.lead} briefs={data.briefs} />
        ) : (
          <section className="v5-lead">
            {/* Shu tilda bosh material yo‘q: sahifada baribir bitta <h1> bo‘lsin (AC-02), ko‘rinmas — dizayn o‘zgarmaydi. */}
            <h1 style={SR_ONLY}>puls.</h1>
          </section>
        )}
        <Latest ctx={ctx} rows={data.latest} leadCount={(data.lead ? 1 : 0) + data.briefs.length} />
      </div>
      {data.dossiers.length ? <Dossiers ctx={ctx} topics={data.dossiers} /> : null}
      <CardBlock ctx={ctx} title={h.analysisTitle} more={href(locale, 'analysis')} items={data.analysis} />
      <CardBlock ctx={ctx} title={h.explainersTitle} more={href(locale, 'explainers')} items={data.explainers} />
      {data.followTopics.length ? (
        <section className="v5-block v5-two p14-single-panel">
          <div className="v5-rulebox">
            <div className="v5-sectionhead">
              <h2>{h.followTitle}</h2>
              <Link href={href(locale, 'topics')} className="v5-link">
                {h.topicsLink}
              </Link>
            </div>
            {data.followTopics.map((topic) => (
              <div className="v5-follow-row" key={topic.id}>
                <div>
                  <h3>
                    <Link href={href(locale, 'topic', topic.slug)}>{topic.name}</Link>
                  </h3>
                  <p>{topic.description}</p>
                </div>
                <FollowButton type="topic" id={String(topic.id)} labels={h} />
              </div>
            ))}
          </div>
        </section>
      ) : null}
      <section className="v5-block v5-two">
        {data.timeline ? (
          <div className="v5-panel">
            <div className="v5-kicker">{h.timelineKicker}</div>
            <h2 style={{ marginTop: 8 }}>{data.timeline.title}</h2>
            <div className="v5-timeline">
              {data.timeline.items.map((a) => {
                const stamp = publishedStamp(a.publishedAt, locale, !!a.dateOnly)
                return (
                  <article className="v5-timeline-item" key={a.id}>
                    {stamp ? <time dateTime={stamp.dateTime}>{stamp.text}</time> : null}
                    <h3>
                      <Link href={pathOf(a, locale)}>{a.title}</Link>
                    </h3>
                    <p>{a.lead}</p>
                  </article>
                )
              })}
            </div>
          </div>
        ) : null}
        <div className="v5-panel">
          <div className="v5-kicker">Puls Data</div>
          <h2 style={{ marginTop: 8 }}>{h.dataTitle}</h2>
          <p>{h.dataText}</p>
          <div className="v5-space">
            <PulsDataChart locale={locale} />
          </div>
          <div className="v5-space">
            <Link className="v5-btn" href={href(locale, 'data')}>
              {h.dataOpen}
            </Link>
          </div>
        </div>
      </section>
      <section className="v5-block">
        <details className="p8-email-options">
          <summary>{h.emailSummary}</summary>
          <section className="v5-newsletter">
            <div className="v5-kicker">{h.newsletterKicker}</div>
            <h2>{h.newsletterTitle}</h2>
            <p>{h.newsletterText}</p>
            <NewsletterForm kind="daily" labels={{ email: h.email, submit: h.newsletterSubmit, saved: h.newsletterSaved }} />
          </section>
        </details>
      </section>
      <TelegramEnd locale={locale} t={ctx.t} home />
    </>
  )
}

function Lead({ ctx, a, briefs }: { ctx: Ctx; a: Article; briefs: Article[] }) {
  const { locale, t, h } = ctx
  const path = pathOf(a, locale)
  const cover = coverOf(a)
  const join = promoText(locale).join
  return (
    <section className="v5-lead">
      <div className="v5-genre">
        {sectionOf(a)?.name} · {genreOf(a, locale)}
        {a.isPremium ? ' · PREMIUM' : ''}
      </div>
      <h1>
        <Link href={path}>{a.title}</Link>
      </h1>
      <p className="v5-lead-deck">{a.lead}</p>
      <CardMeta article={a} locale={locale} t={t} />
      <div className="v5-meta-actions">
        <SaveButton id={String(a.id)} labels={saveLabels(t)} />
        <CardShare id={String(a.id)} url={SITE + path} title={a.title ?? ''} labels={cardShareLabels(t)} end={false} />
      </div>
      <Link className="v5-lead-art" style={{ display: 'block' }} href={path} aria-label={a.title ?? ''}>
        {cover ? <Cover media={cover} alt={a.title ?? ''} t={t} priority sizes={COVER_SIZES.homeLead} /> : null}
      </Link>
      <section className="p8-cta-mini" data-p7-cta="home_compact" aria-label={h.ctaAria}>
        <div>
          <strong>{h.ctaTitle}</strong>
          <p>{h.ctaText}</p>
        </div>
        <div>
          <a className="v5-btn" href={CHANNEL_URL} target="_blank" rel="noopener noreferrer" data-channel="" data-p7-placement="home_compact" aria-label={join}>
            <Icon name="send" />
            {join}
          </a>
        </div>
      </section>
      {briefs.length ? (
        <div className="v5-hero-briefs">
          <h2>{h.editorsPicks}</h2>
          <Link className="v5-link p14-editors-more" href={href(locale, 'editors')}>
            {h.all}
          </Link>
          <div className="v5-briefs">
            {briefs.map((b) => (
              <article className="v5-brief" data-card-id={String(b.id)} key={b.id}>
                <div className="v5-genre"> {sectionOf(b)?.name}</div>
                <h3>
                  <Link href={pathOf(b, locale)}>{b.title}</Link>
                </h3>
                <p>{b.lead}</p>
                <CardMeta article={b} locale={locale} t={t} />
                <div className="v5-meta-actions">
                  <SaveButton id={String(b.id)} small labels={saveLabels(t)} />
                  <CardShare id={String(b.id)} url={SITE + pathOf(b, locale)} title={b.title ?? ''} labels={cardShareLabels(t)} end={false} />
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}

/** So‘nggi yangiliklar: 3-qatordan keyin o‘ng banner, mobil banner esa V26 p25 qoidasi bo‘yicha. */
function Latest({ ctx, rows, leadCount }: { ctx: Ctx; rows: Article[]; leadCount: number }) {
  const { locale, t, h } = ctx
  const mobileAfter = Math.max(0, 6 - leadCount - 1)
  const railAfter = rows.length >= 3 ? 2 : rows.length - 1
  const rail = (
    <div className="p25-right-slot" data-p25-slot="right">
      <Banner kind="rail" placement="home_rail" locale={locale} />
    </div>
  )
  return (
    <aside className="v5-latest">
      <div className="v5-latest-head">
        {h.latestNews}{' '}
        <Link href={href(locale, 'news')} className="v5-link">
          {h.all}
        </Link>
      </div>
      {rows.map((a, i) => {
        const path = pathOf(a, locale)
        return (
          <Fragment key={a.id}>
            <article className="v5-newsrow" data-card-id={String(a.id)}>
              <div className="v5-genre">
                {sectionOf(a)?.name} · {genreOf(a, locale)}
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
            {i === mobileAfter ? (
              <div className="p25-mobile-slot" data-p25-slot="mobile">
                <Banner kind="mobile" placement="home_feed" locale={locale} />
              </div>
            ) : null}
            {i === railAfter ? rail : null}
          </Fragment>
        )
      })}
      {rows.length ? null : rail}
    </aside>
  )
}

function Dossiers({ ctx, topics }: { ctx: Ctx; topics: Topic[] }) {
  const { locale, t, h } = ctx
  return (
    <div className="v6-dossiers-home">
      <div className="v5-sectionhead">
        <h2>{h.dossiersTitle}</h2>
        <Link className="v5-link" href={href(locale, 'topics')}>
          {h.allDossiers}
        </Link>
      </div>
      <div className="v5-cards">
        {topics.map((topic) => {
          const url = href(locale, 'topic', topic.slug)
          const cover = topic.cover && typeof topic.cover === 'object' ? topic.cover : null
          return (
            <article className="v6-dossier-card" key={topic.id}>
              <Link className="v6-dossier-photo" href={url}>
                {cover ? <Cover media={cover} alt={topic.name} t={t} sizes={COVER_SIZES.wideCard} /> : null}
              </Link>
              <div>
                <div className="v5-kicker">{h.dossierKicker}</div>
                <h3>
                  <Link href={url}>{topic.name}</Link>
                </h3>
                <p>{topic.dossierSummary || topic.description}</p>
                <FollowButton type="topic" id={String(topic.id)} labels={h} />
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

function CardBlock({ ctx, title, more, items }: { ctx: Ctx; title: string; more: string; items: Article[] }) {
  if (!items.length) return null
  return (
    <section className="v5-block">
      <div className="v5-sectionhead">
        <h2>{title}</h2>
        <Link className="v5-link" href={more}>
          {ctx.h.all}
        </Link>
      </div>
      <div className="v5-cards">
        {items.map((a) => (
          <StoryCard key={a.id} article={a} locale={ctx.locale} t={ctx.t} />
        ))}
      </div>
    </section>
  )
}

function Cover({
  media,
  alt,
  t,
  eager = false,
  priority = false,
  sizes,
}: {
  media: Media
  alt: string
  t: ArticleDictionary
  eager?: boolean
  priority?: boolean
  sizes?: string
}) {
  return (
    <>
      <CoverImage media={media} alt={media.isAIIllustration ? `${alt} — ${t.aiIllustration}` : alt} eager={eager} priority={priority} sizes={sizes} />
      {media.isAIIllustration ? <span className="v6-ai">{t.aiIllustration}</span> : null}
    </>
  )
}
