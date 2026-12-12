import type { Metadata } from 'next'
import Link from 'next/link'

import { FollowButton } from '@/components/home/FollowButton'
import { MyPuls } from '@/components/reader/MyPuls'
import { MYPULS_TABS, type MyPulsTab } from '@/components/reader/mypuls-tabs'
import { payloadClient } from '@/lib/articles'
import { getHomeDictionary } from '@/lib/dict-home'
import { getReaderDictionary } from '@/lib/dict-reader'
import type { Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { ViewProps } from './types'

/** Mening Puls’im (V26 #/mypuls). Shaxsiy ma’lumot faqat shu brauzerda (localStorage), shuning uchun noindex. */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const t = getReaderDictionary(locale)
  return pageMetadata({ locale, path: href(locale, 'mypuls'), title: t.mypulsTitle, description: t.mypulsDesc, languages: hreflangs((l) => href(l, 'mypuls')), noindex: true })
}

/** V26 “Kuzatuvlar” tabi: barcha mavzu, tashkilot va mualliflar kuzatish tugmasi bilan. */
async function Following({ locale }: { locale: Locale }) {
  const t = getReaderDictionary(locale)
  const h = getHomeDictionary(locale)
  const payload = await payloadClient()
  const [topics, orgs, authors] = await Promise.all([
    payload.find({ collection: 'topics', locale, depth: 0, limit: 500, sort: ['order', 'id'], where: { followable: { not_equals: false } } }),
    payload.find({ collection: 'organizations', locale, depth: 0, limit: 500, sort: ['id'] }),
    payload.find({ collection: 'authors', locale, depth: 0, limit: 200, sort: ['id'] }),
  ])
  const labels = { follow: h.follow, following: h.following, followToast: h.followToast, unfollowToast: h.unfollowToast }
  return (
    <div className="v5-two">
      <section className="v5-panel">
        <h2>{t.topics}</h2>
        {topics.docs
          .filter((x) => x.name && x.slug)
          .map((x) => (
            <div className="v5-follow-row" key={x.id}>
              <Link href={href(locale, 'topic', x.slug)}>{x.name}</Link>
              <FollowButton type="topic" id={String(x.id)} labels={labels} />
            </div>
          ))}
      </section>
      <section className="v5-panel">
        <h2>{t.organizations}</h2>
        {orgs.docs
          .filter((x) => x.name && x.slug)
          .map((x) => (
            <div className="v5-follow-row" key={x.id}>
              <Link href={href(locale, 'organization', x.slug)}>{x.name}</Link>
              <FollowButton type="organization" id={String(x.id)} labels={labels} />
            </div>
          ))}
        <h2 className="v6-space">{t.authors}</h2>
        {authors.docs
          .filter((x) => x.name && x.slug)
          .map((x) => (
            <div className="v5-follow-row" key={x.id}>
              <Link href={href(locale, 'authors', x.slug)}>{x.name}</Link>
              <FollowButton type="author" id={String(x.id)} labels={labels} />
            </div>
          ))}
      </section>
    </div>
  )
}

export async function View({ locale, searchParams }: ViewProps) {
  const raw = Array.isArray(searchParams.tab) ? searchParams.tab[0] : searchParams.tab
  const tab: MyPulsTab = (MYPULS_TABS as readonly string[]).includes(raw ?? '') ? (raw as MyPulsTab) : 'feed'
  return <MyPuls locale={locale} tab={tab} following={tab === 'following' ? <Following locale={locale} /> : null} />
}
