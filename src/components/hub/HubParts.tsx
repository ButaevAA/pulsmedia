import type { ReactNode } from 'react'

import { JsonLd } from '@/components/site/JsonLd'
import type { HubDictionary } from '@/lib/dict-hub'
import { formatDate } from '@/lib/format'
import { hubCollectionLd, hubSite, type HubLdItem } from '@/lib/hub'
import type { Locale } from '@/lib/i18n'
import { WEBSITE_ID } from '@/lib/jsonld'

/** Sana (Asia/Samarkand) yoki “sana ko‘rsatilmagan”. */
export function HubDate({ value, locale, h }: { value: string | null | undefined; locale: Locale; h: HubDictionary }) {
  if (!value) return <span>{h.noDate}</span>
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return <span>{h.noDate}</span>
  return <time dateTime={d.toISOString()}>{formatDate(d, locale)}</time>
}

/** Tashqi (asosiy sayt yoki manba) havola. */
export function Ext({ href, children }: { href: string | null | undefined; children: ReactNode }) {
  if (!href) return <span>—</span>
  return <a href={href}>{children}</a>
}

/** Sahifa boshi: V26 .v5-pagehead + son va so‘nggi yangilanish + asosiy sayt va API tugmalari. */
export function HubHead({
  locale,
  h,
  title,
  lead,
  count,
  lastmod,
  mainHref,
  apiHref,
}: {
  locale: Locale
  h: HubDictionary
  title: string
  lead: string
  count?: number
  lastmod?: string | null
  mainHref?: string | null
  apiHref?: string | null
}) {
  return (
    <div className="v5-pagehead">
      <div>
        <div className="v5-kicker">{h.kicker}</div>
        <h1>{title}</h1>
        <p>{lead}</p>
        {count !== undefined ? (
          <div className="v5-metadata">
            <span>
              {count} {h.items}
            </span>
            <span>·</span>
            <span>
              {h.updated}: <HubDate value={lastmod} locale={locale} h={h} />
            </span>
          </div>
        ) : null}
      </div>
      {mainHref || apiHref ? (
        <div className="v5-actions">
          {mainHref ? (
            <a className="v5-btn" href={mainHref}>
              {h.mainPage}
            </a>
          ) : null}
          {apiHref ? (
            <a className="v5-btn" href={apiHref}>
              {h.api}
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** Kam materialli bo‘lim: halol izoh (sahifa noindex). */
export function ThinNote({ h, count }: { h: HubDictionary; count: number }) {
  return (
    <div className="v5-empty" style={{ marginBottom: 23 }}>
      <strong>{h.thin}</strong>
      {count ? h.thinNote : h.empty}
    </div>
  )
}

export function HubLd({ locale, path, name, description, lastmod, items }: { locale: Locale; path: string; name: string; description?: string | null; lastmod?: string | null; items: HubLdItem[] }) {
  return <JsonLd data={hubCollectionLd({ url: hubSite() + path, name, description, locale, dateModified: lastmod, items, websiteId: WEBSITE_ID })} />
}
