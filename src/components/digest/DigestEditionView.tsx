import Link from 'next/link'

import { CardShare } from '@/components/article/ShareBar'
import { cardShareLabels, SITE } from '@/components/cards/StoryCard'
import { NewsletterForm } from '@/components/home/NewsletterForm'
import { Banner } from '@/components/promo/Banner'
import { PageAlternates } from '@/components/site/alternates'
import { isLiveIn, sectionOf, topicsOf } from '@/lib/articles'
import { getArticleDictionary } from '@/lib/dict-article'
import { getDigestDictionary } from '@/lib/dict-digest'
import { getHomeDictionary } from '@/lib/dict-home'
import { editionRange } from '@/lib/digests'
import { formatClock, formatDate } from '@/lib/format'
import { locales, type Locale } from '@/lib/i18n'
import { articleHref, digestHref, href, type DigestKind } from '@/lib/routes'
import type { Article, Digest } from '@/payload-types'

import { CopyEditionButton, DigestAudio, DigestDateForm } from './DigestControls'

const dayOf = (date: string) => new Date(`${date}T12:00:00+05:00`)

/** V26 digest(kind) yakuniy DOM: sarlavha, tur yorliqlari, sana formasi, nashr bandlari, obuna va banner. */
export async function DigestEditionView({ locale, kind, date, edition }: { locale: Locale; kind: DigestKind; date: string; edition: Digest | null }) {
  const t = getDigestDictionary(locale)
  const h = getHomeDictionary(locale)
  const at = getArticleDictionary(locale)
  const title = t.kinds[kind]
  const archive = digestHref(locale)

  const head = (
    <>
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">puls.</div>
          <h1>{title}</h1>
          <p>{t.editionDesc}</p>
        </div>
        <Link className="v5-btn" href={archive}>
          {t.archiveLink}
        </Link>
      </div>
      <nav className="v5-tabs" aria-label={t.tabsLabel}>
        {(['morning', 'evening'] as const).map((k) => (
          <Link key={k} href={digestHref(locale, k, date || undefined)} aria-current={k === kind ? 'page' : undefined}>
            {t.kinds[k]}
          </Link>
        ))}
      </nav>
      <DigestDateForm date={date} kind={kind} base={digestHref(locale, kind)} archive={archive} labels={{ date: t.dateLabel, open: t.open }} />
    </>
  )

  if (!edition) {
    const range = await editionRange(locale)
    return (
      <>
        {head}
        <div className="v5-empty">
          <strong>{t.emptyTitle}</strong>
          {range ? t.emptyRange(formatDate(dayOf(range.from), locale), formatDate(dayOf(range.to), locale)) : t.emptyNone}
          <div className="v5-space">
            <Link className="v5-btn" href={archive}>
              {t.toArchive}
            </Link>
          </div>
        </div>
      </>
    )
  }

  const items = (edition.items ?? []).map((item) => {
    const a = item.article && typeof item.article === 'object' ? (item.article as Article) : null
    const live = !!a && a._status === 'published' && isLiveIn(a, locale)
    return { item, a, live }
  })
  const editionKey = edition.edition ?? `${edition.date}-${edition.kind}`
  const url = SITE + digestHref(locale, kind, edition.date)
  const speech = `${title}. ${formatDate(dayOf(edition.date), locale)}. ${items.map(({ item }) => `${item.title ?? ''}. ${item.summary ?? ''} ${item.context ?? ''}`).join(' ')}`
  const alternates = Object.fromEntries(locales.filter((l) => (edition.liveLocales ?? []).includes(l)).map((l) => [l, digestHref(l, kind, edition.date)]))

  return (
    <>
      <PageAlternates value={alternates} />
      {head}
      <div className="v6-edition-meta" data-edition-id={editionKey}>
        {[formatDate(dayOf(edition.date), locale), edition.publishedAt ? formatClock(new Date(edition.publishedAt)) : null, t.items(items.length), editionKey].filter(Boolean).join(' · ')}
      </div>
      <div className="v5-two">
        <section>
          <div className="v5-digest-audio">
            <div>
              <h2>{t.audioTitle}</h2>
              <p className="v5-tiny">{t.audioHint}</p>
            </div>
            <DigestAudio
              id={editionKey}
              text={speech}
              lang={t.speechLang}
              labels={{
                listen: t.listen,
                stop: t.stop,
                unsupported: t.audioUnsupported,
                paused: t.audioPaused,
                resumed: t.audioResumed,
                playing: t.audioPlaying,
                started: t.audioStarted,
                ended: t.audioEnded,
                stopped: t.audioStopped,
                error: t.audioError,
              }}
            />
          </div>
          {items.map(({ item, a, live }, i) => {
            const path = live && a ? articleHref(locale, sectionOf(a)?.key, a.slug) : null
            const topic = a ? topicsOf(a)[0] : undefined
            return (
              <article key={item.id ?? i} className="v5-digest-item" data-edition-item={a ? String(a.id) : undefined}>
                <div className="v5-genre">{a ? (sectionOf(a)?.name ?? '') : ''}</div>
                <h2>{path ? <Link href={path}>{item.title}</Link> : item.title}</h2>
                <p>{item.summary}</p>
                {item.context ? <p className="v6-edition-context">{item.context}</p> : null}
                {path && a ? (
                  <div className="v5-meta-actions">
                    <Link className="v5-link" href={path}>
                      {t.fullMaterial}
                    </Link>
                    {topic ? (
                      <Link className="v5-link" href={href(locale, 'topic', topic.slug)}>
                        {t.topicDossier}
                      </Link>
                    ) : null}
                    <CardShare id={String(a.id)} url={SITE + path} title={a.title ?? ''} labels={cardShareLabels(at)} end={false} />
                  </div>
                ) : null}
              </article>
            )
          })}
          <div className="v5-space">
            <CopyEditionButton id={editionKey} url={url} labels={{ copy: t.copyEdition, copied: t.copiedEdition }} />
          </div>
        </section>
        <aside>
          <section className="v5-newsletter">
            <div className="v5-kicker">{h.newsletterKicker}</div>
            <h2>{h.newsletterTitle}</h2>
            <p>{h.newsletterText}</p>
            <NewsletterForm kind={kind} labels={{ email: h.email, submit: h.newsletterSubmit, saved: h.newsletterSaved }} />
          </section>
          <div className="p25-right-slot" data-p25-slot="right">
            <Banner kind="rail" placement="article_rail" locale={locale} />
          </div>
        </aside>
      </div>
    </>
  )
}
