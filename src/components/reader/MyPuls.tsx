'use client'

import Link from 'next/link'
import { type FormEvent, Fragment, type ReactNode, useEffect, useState } from 'react'

import { getReaderDictionary } from '@/lib/dict-reader'
import { useFollows } from '@/lib/follows'
import { formatClock, formatDate } from '@/lib/format'
import type { Locale } from '@/lib/i18n'
import { type FollowedItem, loadFollowed } from '@/lib/reader-actions'
import { isUnread, markRead, useReads } from '@/lib/reads'
import { href } from '@/lib/routes'
import { useSaved } from '@/lib/saved'
import { notify } from '@/lib/toast'
import { usePriorVisit } from '@/lib/visits'

import type { MyPulsTab } from './mypuls-tabs'


function Empty({ title, text, url, label }: { title: string; text: string; url: string; label: string }) {
  return (
    <div className="v5-empty">
      <strong>{title}</strong>
      {text}
      <div className="v5-space">
        <Link className="v5-btn" href={url}>
          {label}
        </Link>
      </div>
    </div>
  )
}

/** Kuzatuvdagi materiallar (server action orqali; kuzatuvlar o‘zgarsa qayta yuklanadi). */
function useFollowed(locale: Locale, follows: string[]) {
  const key = follows.join(',')
  const [state, setState] = useState<{ key: string; items: FollowedItem[] } | null>(null)
  useEffect(() => {
    if (!key) return
    let alive = true
    loadFollowed(locale, key.split(','))
      .then((items) => alive && setState({ key, items }))
      .catch(() => alive && setState({ key, items: [] }))
    return () => {
      alive = false
    }
  }, [key, locale])
  if (!key) return [] as FollowedItem[]
  return state?.key === key ? state.items : state ? state.items : null
}

/** Xabarnoma tanlovi (faqat shu brauzerda; yuborish hali ulanmagan). */
const NOTIFY_KEY = 'puls:notifications'
type NotifyPrefs = { frequency: string; channel: string; email: string }
const DEFAULT_PREFS: NotifyPrefs = { frequency: 'daily', channel: 'email', email: '' }

function SettingsForm({ locale }: { locale: Locale }) {
  const t = getReaderDictionary(locale)
  const [prefs, setPrefs] = useState<NotifyPrefs>(DEFAULT_PREFS)
  const [status, setStatus] = useState('')
  const [ready, setReady] = useState(0)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(NOTIFY_KEY) || 'null')
      if (saved && typeof saved === 'object') setPrefs({ ...DEFAULT_PREFS, ...saved })
    } catch {}
    setReady((n) => n + 1)
  }, [])
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    if (!form.reportValidity()) return
    const f = new FormData(form)
    const next = { frequency: String(f.get('frequency')), channel: String(f.get('channel')), email: String(f.get('email') || '').trim() }
    try {
      localStorage.setItem(NOTIFY_KEY, JSON.stringify(next))
    } catch {}
    setPrefs(next)
    setStatus(t.settingsSaved)
  }
  return (
    <form id="v6-notification-form" className="v6-settings" onSubmit={onSubmit} key={ready}>
      <label className="v5-field">
        {t.frequency}
        <select className="v5-select" name="frequency" defaultValue={prefs.frequency}>
          {(Object.keys(t.frequencies) as (keyof typeof t.frequencies)[]).map((k) => (
            <option key={k} value={k}>
              {t.frequencies[k]}
            </option>
          ))}
        </select>
      </label>
      <label className="v5-field">
        {t.channel}
        <select className="v5-select" name="channel" defaultValue={prefs.channel} onChange={(e) => setPrefs((p) => ({ ...p, channel: e.target.value }))}>
          {(Object.keys(t.channels) as (keyof typeof t.channels)[]).map((k) => (
            <option key={k} value={k}>
              {t.channels[k]}
            </option>
          ))}
        </select>
      </label>
      <label className="v5-field">
        {t.email}
        <input className="v5-input" type="email" name="email" defaultValue={prefs.email} placeholder="email@example.com" required={prefs.channel === 'email'} />
      </label>
      <button className="v5-btn v5-btn-primary" type="submit">
        {t.saveChoice}
      </button>
      <p className="v5-sub">{t.settingsNote}</p>
      <div id="v6-settings-status" role="status">
        {status}
      </div>
    </form>
  )
}

/** V26 mypuls(): sarlavha, tablar va tanlangan tab (kuzatuvlar ro‘yxati serverda chiziladi). */
export function MyPuls({ locale, tab, following }: { locale: Locale; tab: MyPulsTab; following: ReactNode }) {
  const t = getReaderDictionary(locale)
  const follows = useFollows()
  const saved = useSaved()
  const reads = useReads()
  const prior = usePriorVisit()
  const items = useFollowed(locale, follows)
  const list = items ?? []
  const updates = list.filter((x) => isUnread(reads, x.id, x.rev))
  const base = href(locale, 'mypuls')
  const tabUrl = (id: MyPulsTab) => (id === 'feed' ? base : `${base}?tab=${id}`)
  const followingUrl = tabUrl('following')
  const count = (type: string) => follows.filter((k) => k.startsWith(type + ':')).length

  let body: ReactNode
  if (tab === 'following') body = following
  else if (tab === 'settings')
    body = (
      <section className="v5-panel v6-narrow">
        <h2>{t.settingsTitle}</h2>
        <SettingsForm locale={locale} />
      </section>
    )
  else if (tab === 'updates')
    body = (
      <section>
        <div className="v5-sectionhead">
          <h2>{t.updatesTitle}</h2>
          <button
            type="button"
            className="v5-btn"
            data-action="v6-mark-seen"
            data-id=""
            onClick={() => {
              markRead(Object.fromEntries(list.map((x) => [x.id, x.rev])))
              notify(t.markSeenToast)
            }}
          >
            {t.markSeen}
          </button>
        </div>
        {items === null ? null : updates.length ? (
          updates.map((x) => (
            <article className="v6-result" key={x.id}>
              <span className="v5-genre">{t.inYourFollows}</span>
              <h3>
                <Link href={x.path}>{x.title}</Link>
              </h3>
              <p>
                {formatDate(new Date(x.rev), locale)} · {reads[x.id] ? t.newRevision : t.notRead}
              </p>
            </article>
          ))
        ) : (
          <Empty title={t.updatesEmptyTitle} text={t.updatesEmptyText} url={followingUrl} label={t.manageFollows} />
        )}
      </section>
    )
  else {
    const since = prior ? list.filter((x) => x.rev > prior) : []
    body = (
      <>
        <div className="v5-two">
          <section className="v5-panel">
            <h2>{t.sinceTitle}</h2>
            {prior ? (
              <p className="v5-sub">{t.priorVisit(`${formatDate(new Date(prior), locale)}, ${formatClock(new Date(prior))}`)}</p>
            ) : prior === null ? (
              <p>{t.firstVisit}</p>
            ) : null}
            {since.length ? since.map((x) => <Fragment key={x.id}>{x.row}</Fragment>) : prior === undefined ? null : <p className="v6-space">{prior ? t.nothingSince : t.nextVisit}</p>}
          </section>
          <section className="v5-panel">
            <h2>{t.choicesTitle}</h2>
            <dl className="v6-kv">
              {(
                [
                  [t.topics, count('topic')],
                  [t.organizations, count('organization')],
                  [t.authors, count('author')],
                  [t.saved, saved.length],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <Link className="v5-btn" href={followingUrl}>
              {t.manageFollows}
            </Link>
          </section>
        </div>
        <section className="v5-block">
          <div className="v5-sectionhead">
            <h2>{t.feedTitle}</h2>
            <span className="v5-sub">{t.feedCount(list.length)}</span>
          </div>
          {items === null ? null : list.length ? (
            <div className="v5-cards">{list.map((x) => <Fragment key={x.id}>{x.card}</Fragment>)}</div>
          ) : (
            <Empty title={t.feedEmptyTitle} text={t.feedEmptyText} url={followingUrl} label={t.startFollowing} />
          )}
        </section>
      </>
    )
  }

  return (
    <>
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">puls.</div>
          <h1>{t.mypulsTitle}</h1>
          <p>{t.mypulsDesc}</p>
        </div>
        <Link className="v5-btn" href={href(locale, 'saved')}>
          {t.savedButton(saved.length)}
        </Link>
      </div>
      <nav className="v5-tabs v6-scrolltabs" aria-label={t.tabsLabel}>
        {(
          [
            ['feed', t.tabFeed],
            ['updates', t.tabUpdates(updates.length)],
            ['following', t.tabFollowing],
            ['settings', t.tabSettings],
          ] as const
        ).map(([id, label]) => (
          <Link key={id} href={tabUrl(id)} aria-current={tab === id ? 'page' : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      {body}
    </>
  )
}
