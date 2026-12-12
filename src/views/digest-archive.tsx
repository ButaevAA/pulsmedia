import type { Metadata } from 'next'
import Link from 'next/link'

import { getDigestDictionary } from '@/lib/dict-digest'
import { isValidDate } from '@/lib/digest-readiness'
import { listEditions } from '@/lib/digests'
import { formatClock, formatDate } from '@/lib/format'
import type { Locale } from '@/lib/i18n'
import { DIGEST_KINDS, digestHref, type DigestKind } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { ViewProps } from './types'

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''
const dayOf = (date: string) => new Date(`${date}T12:00:00+05:00`)

/** Dayjest arxivi (V26 #/digest-archive): tur va sana filtri, nashrlar ro‘yxati (eng yangisi birinchi). */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const t = getDigestDictionary(locale)
  const all = await listEditions(locale)
  return pageMetadata({
    locale,
    path: digestHref(locale),
    title: t.archiveTitle,
    description: t.archiveDesc(new Set(all.map((e) => e.date)).size, all.length),
    languages: hreflangs((l) => digestHref(l)),
  })
}

export async function View({ locale, searchParams }: ViewProps) {
  const t = getDigestDictionary(locale)
  const kindParam = one(searchParams.kind)
  const dateParam = one(searchParams.date)
  const kind = (DIGEST_KINDS as readonly string[]).includes(kindParam) ? (kindParam as DigestKind) : undefined
  const date = isValidDate(dateParam) ? dateParam : undefined
  const all = await listEditions(locale)
  const items = kind || date ? await listEditions(locale, kind, date) : all
  const archive = digestHref(locale)

  return (
    <>
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">puls.</div>
          <h1>{t.archiveTitle}</h1>
          <p>{t.archiveDesc(new Set(all.map((e) => e.date)).size, all.length)}</p>
        </div>
      </div>
      {/* V26 #v6-archive-form: oddiy GET forma — JS’siz ham ishlaydi. */}
      <form id="v6-archive-form" className="v5-filters" action={archive} method="get">
        <label className="v5-field">
          {t.kindLabel}
          <select className="v5-select" name="kind" defaultValue={kind ?? ''}>
            <option value="">{t.all}</option>
            {DIGEST_KINDS.map((k) => (
              <option key={k} value={k}>
                {t.kinds[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="v5-field">
          {t.date}
          <input className="v5-input" name="date" type="date" defaultValue={date ?? ''} />
        </label>
        <button className="v5-btn" type="submit">
          {t.filter}
        </button>
        <Link className="v5-link" href={archive}>
          {t.clear}
        </Link>
      </form>
      {items.length ? (
        <div className="v6-edition-list">
          {items.map((e) => {
            const first = e.items?.[0]?.title
            const desc = [e.publishedAt ? formatClock(new Date(e.publishedAt)) : null, t.items(e.items?.length ?? 0), first].filter(Boolean).join(' · ')
            return (
              <article key={e.id} className="v6-result">
                <span className="v5-genre">{t.rowTag}</span>
                <h3>
                  <Link href={digestHref(locale, e.kind, e.date)}>{`${t.kinds[e.kind]} · ${formatDate(dayOf(e.date), locale)}`}</Link>
                </h3>
                <p>{desc}</p>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="v5-empty">
          <strong>{t.archiveEmptyTitle}</strong>
          {t.archiveEmptyText}
          <div className="v5-space">
            <Link className="v5-btn" href={archive}>
              {t.allEditions}
            </Link>
          </div>
        </div>
      )}
    </>
  )
}
