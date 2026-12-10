import type { Metadata } from 'next'
import Link from 'next/link'

import { FollowButton } from '@/components/home/FollowButton'
import { getHomeDictionary } from '@/lib/dict-home'
import { getTopicsDictionary } from '@/lib/dict-topics'
import type { Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'
import { getTopics } from '@/lib/topics'

import type { ViewProps } from './types'

/** Mavzular ro‘yxati (V26 #/topics). */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const t = getTopicsDictionary(locale)
  return { title: t.indexTitle, description: t.indexDesc, alternates: { canonical: href(locale, 'topics') } }
}

export async function View({ locale }: ViewProps) {
  const t = getTopicsDictionary(locale)
  const h = getHomeDictionary(locale)
  const topics = await getTopics(locale)
  return (
    <>
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">{t.brandKicker}</div>
          <h1>{t.indexTitle}</h1>
          <p>{t.indexDesc}</p>
        </div>
      </div>
      <div className="v5-topics-grid">
        {topics.map((topic) => {
          const url = href(locale, 'topic', topic.slug)
          return (
            <section className="v5-topic-panel" key={topic.id}>
              <div className="v5-kicker">{t.panelKicker}</div>
              <h2>
                <Link href={url}>{topic.name}</Link>
              </h2>
              <p>{topic.description}</p>
              <div className="v5-actions">
                <FollowButton type="topic" id={String(topic.id)} labels={h} />
                <Link className="v5-link" href={url}>
                  {t.open}
                </Link>
              </div>
            </section>
          )
        })}
      </div>
    </>
  )
}
