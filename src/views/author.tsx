import type { Metadata } from 'next'
import Link from 'next/link'
import { cache } from 'react'

import { Icon } from '@/components/Icon'
import { StoryCard } from '@/components/cards/StoryCard'
import { JsonLd } from '@/components/site/JsonLd'
import { isLiveIn, payloadClient } from '@/lib/articles'
import { getArticleDictionary } from '@/lib/dict-article'
import { getAuthorDictionary } from '@/lib/dict-author'
import type { Locale } from '@/lib/i18n'
import { profileGraph } from '@/lib/jsonld'
import { href, TELEGRAM_URL } from '@/lib/routes'
import { getFounder, getSiteSettings, hreflangs, pageMetadata, templateTitle } from '@/lib/seo'
import type { Author, Media } from '@/payload-types'

import type { SlugViewProps } from './types'

/** Muallif sahifasida ko‘rsatiladigan maqolalar chegarasi (V26 da hammasi; xavfsiz yuqori chegara). */
const MAX_ITEMS = 100

const getAuthor = cache(async (locale: Locale, slug: string) => {
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'authors', locale, depth: 1, limit: 1, where: { slug: { equals: slug } } })
  return res.docs[0] ?? null
})

/** V26 p18Pool().filter(author).sort(yangisi birinchi): shu tilda nashr qilingan materiallar. */
const getAuthorArticles = cache(async (locale: Locale, authorId: number, excluded: number[] = []) => {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'articles',
    locale,
    depth: 1,
    limit: MAX_ITEMS,
    sort: ['-publishedAt', 'id'],
    where: { and: [{ _status: { equals: 'published' } }, { liveLocales: { in: [locale] } }, { authors: { in: [authorId] } }, ...(excluded.length ? [{ id: { not_in: excluded } }] : [])] },
  })
  return res.docs.filter((a) => isLiveIn(a, locale))
})

const isEditorial = (a: Author) => a.kind === 'organization'

/** V26 author(): sarlavha ustidagi qisqa lavozim va bio. Bo‘sh maydon o‘rniga V26 dagi tasdiqlangan matn. */
function profileText(a: Author, locale: Locale) {
  const d = getAuthorDictionary(locale)
  if (isEditorial(a)) return { role: d.editorialRole, bio: d.editorialBio }
  if (a.isFounder) return { role: d.founderRole, bio: a.shortBio || d.founderBio }
  return { role: a.role ?? '', bio: a.shortBio ?? '' }
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

const linkedinOf = (a: Author) => a.links?.find((l) => /linkedin\.com/i.test(l.url))

/** Muallif sahifasi (V26 #/author/:id). */
export async function metadata(locale: Locale, slug: string): Promise<Metadata | null> {
  const a = await getAuthor(locale, slug)
  if (!a) return null
  const s = await getSiteSettings(locale)
  const photo = a.photo && typeof a.photo === 'object' ? (a.photo as Media) : null
  return pageMetadata({
    locale,
    path: href(locale, 'authors', a.slug),
    // V26: “Abdulla Butaev | puls.”; CMSdagi seoTitle yoki muallif sahifasi shabloni ustun.
    title: a.seoTitle || templateTitle(s?.authorTitleTemplate, a.name),
    description: a.seoDescription || profileText(a, locale).bio,
    languages: hreflangs((l) => href(l, 'authors', a.slug)),
    image: photo,
    imageAlt: a.name,
    type: 'profile',
  })
}

export async function View({ locale, slug }: SlugViewProps) {
  const a = await getAuthor(locale, slug)
  if (!a) return null
  const d = getAuthorDictionary(locale)
  const t = getArticleDictionary(locale)
  const items = await getAuthorArticles(locale, a.id, (a.excludedArticles ?? []).map((x) => (typeof x === 'object' && x ? x.id : x)))
  const editorial = isEditorial(a)
  const { role, bio } = profileText(a, locale)
  const linkedin = editorial ? undefined : linkedinOf(a)
  const [settings, founder] = await Promise.all([getSiteSettings(locale), getFounder(locale)])
  const ld = profileGraph({ author: a, locale, role, bio, settings, founder })
  return (
    <>
      <JsonLd data={ld} />
      <section className="p18-author-profile">
        <span className="p18-author-avatar">{editorial ? 'p.' : initialsOf(a.name)}</span>
        <div>
          <div className="v5-kicker">{role}</div>
          <h1>{a.name}</h1>
          <p>{bio}</p>
          <div className="p18-author-links">
            {editorial ? <Link href={href(locale, 'policy')}>{d.policy}</Link> : null}
            {linkedin ? (
              <a href={linkedin.url} target="_blank" rel="noopener noreferrer">
                <Icon name="linkedin" />
                LinkedIn
              </a>
            ) : null}
            <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer">
              <Icon name="send" />
              @pulsnotes
            </a>
          </div>
        </div>
      </section>
      {items.length ? (
        <section className="p18-hub-section">
          <h2>{d.latest}</h2>
          <div className="v5-cards">
            {items.map((x, i) => (
              <StoryCard key={x.id} article={x} locale={locale} t={t} eager={i === 0} />
            ))}
          </div>
        </section>
      ) : (
        <p className="p18-author-empty">{d.empty}</p>
      )}
    </>
  )
}
