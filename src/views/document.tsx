import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { DocSectionTarget } from '@/components/document/DocSectionTarget'
import { JsonLd } from '@/components/site/JsonLd'
import { getArticleDictionary } from '@/lib/dict-article'
import { getDocumentDictionary } from '@/lib/dict-document'
import { formatDate } from '@/lib/format'
import { locales, type Locale } from '@/lib/i18n'
import { regulationGraph } from '@/lib/jsonld'
import { docStatusLabel, docTypeLabel, isLegalAct, primaryDate } from '@/lib/regulations'
import { getAmendingRegulations, getRegulation, getRegulationTitles } from '@/lib/regulations-data'
import { href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'
import type { Organization, Regulation, Source } from '@/payload-types'

import type { SlugViewProps } from './types'

const rel = <T,>(x: unknown) => (x && typeof x === 'object' ? (x as T) : null)
const day = (value: string | null | undefined, locale: Locale) => (value ? formatDate(new Date(value), locale) : '')
const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
const paragraphs = (text: string) => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)

/** Sahifadagi maqom qatori: CMSdagi matn, bo‘lmasa holat nomi. */
const statusLine = (r: Regulation, locale: Locale) => r.statusText || docStatusLabel(r.status, locale)

/** Tashkilot shu tilda nomi bilan (nom kiritilmagan bo‘lsa havola chiqmaydi). */
const orgsOf = (list: unknown[] | null | undefined) => (list ?? []).map((x) => rel<Organization>(x)).filter((o): o is Organization => !!o?.name && !!o.slug)

export async function metadata(locale: Locale, slug: string): Promise<Metadata | null> {
  const r = await getRegulation(locale, slug)
  if (!r) return null
  const d = getDocumentDictionary(locale)
  const titles = await getRegulationTitles(r.id)
  const ready = locales.filter((l) => titles[l])
  return pageMetadata({
    locale,
    path: href(locale, 'document', r.slug),
    title: d.seoTitle(r.title),
    description: r.summary || [statusLine(r, locale), docTypeLabel(r.docType, locale)].join(' · '),
    languages: hreflangs((l) => href(l, 'document', r.slug), ready),
    ogTitle: r.title,
  })
}

function Kv({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="v6-kv">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Hujjat sahifasi (V26 #/document/:id, yakuniy documentPage DOM’i). */
export async function View({ locale, slug }: SlugViewProps) {
  const r = await getRegulation(locale, slug)
  if (!r) return null
  const d = getDocumentDictionary(locale)
  const t = getArticleDictionary(locale)
  const path = href(locale, 'document', r.slug)

  const issuer = orgsOf([r.issuer])[0] ?? null
  const affected = orgsOf(r.affectedEntities).filter((o) => o.id !== issuer?.id)
  // Sarlavhadagi tugma va qidiruv: chiqargan tashkilot, bo‘lmasa birinchi tegishli tashkilot (V26: hujjat egasi).
  const org = issuer ?? affected[0] ?? null
  const source = rel<Source>(r.sourceRef)
  const amends = (r.amends ?? []).map((x) => rel<Regulation>(x)).filter((x): x is Regulation => !!x?.title && x._status === 'published')
  const amendedBy = [...(r.amendedBy ?? []).map((x) => rel<Regulation>(x)).filter((x): x is Regulation => !!x?.title && x._status === 'published'), ...(await getAmendingRegulations(locale, r.id))].filter(
    (x, i, list) => list.findIndex((y) => y.id === x.id) === i,
  )
  const date = primaryDate(r)
  const none = d.noData
  const docLinks = (list: Regulation[]) =>
    list.map((x, i) => (
      <span key={x.id}>
        {i ? ', ' : ''}
        <Link href={href(locale, 'document', x.slug)}>{x.title}</Link>
      </span>
    ))
  const orgLink = (o: Organization) => <Link href={href(locale, 'organization', o.slug)}>{o.name}</Link>

  // Rekvizitlar: huquqiy hujjatda doim (yetishmagani “ma’lumot yo‘q”); boshqa hujjatlarda sarlavha va metadata
  // qatoridan tashqari rasmiy ma’lumot kiritilgan bo‘lsa.
  const extra = !!(r.officialId || r.adoptedAt || r.effectiveAt || r.expiresAt || r.originalUrl || source?.url || affected.length || amends.length || amendedBy.length)
  const showDetails = isLegalAct(r.docType) || extra
  const rows: [string, ReactNode][] = [
    [d.officialId, r.officialId || none],
    [d.issuer, issuer ? orgLink(issuer) : none],
    [d.status, docStatusLabel(r.status, locale)],
    [d.adopted, day(r.adoptedAt, locale) || none],
    ...(r.publishedAt ? ([[d.published, day(r.publishedAt, locale)]] as [string, ReactNode][]) : []),
    [d.effective, day(r.effectiveAt, locale) || none],
    ...(r.expiresAt ? ([[d.expires, day(r.expiresAt, locale)]] as [string, ReactNode][]) : []),
    [
      d.original,
      r.originalUrl ? (
        <a href={r.originalUrl} target="_blank" rel="noopener noreferrer">
          {host(r.originalUrl)}
        </a>
      ) : (
        none
      ),
    ],
    ...(source?.url
      ? ([
          [
            d.source,
            <a key="s" href={source.url} target="_blank" rel="noopener noreferrer">
              {source.title || source.name}
            </a>,
          ],
        ] as [string, ReactNode][])
      : []),
    ...(affected.length ? ([[d.affected, affected.map((o, i) => <span key={o.id}>{i ? ', ' : ''}{orgLink(o)}</span>)]] as [string, ReactNode][]) : []),
    ...(amends.length ? ([[d.amends, docLinks(amends)]] as [string, ReactNode][]) : []),
    ...(amendedBy.length ? ([[d.amendedBy, docLinks(amendedBy)]] as [string, ReactNode][]) : []),
  ]

  const ld = regulationGraph({
    locale,
    path,
    title: r.title,
    docType: r.docType,
    status: r.status,
    officialId: r.officialId,
    adoptedAt: r.adoptedAt,
    publishedAt: r.publishedAt,
    effectiveAt: r.effectiveAt,
    expiresAt: r.expiresAt,
    originalUrl: r.originalUrl,
    summary: r.summary,
    issuer: issuer ? { slug: issuer.slug, name: issuer.name, path: href(locale, 'organization', issuer.slug) } : null,
    affected: affected.map((o) => ({ slug: o.slug, name: o.name })),
    amends: amends.map((x) => href(locale, 'document', x.slug)),
    amendedBy: amendedBy.map((x) => href(locale, 'document', x.slug)),
    crumbs: [
      { name: t.home, path: href(locale) },
      ...(org ? [{ name: org.name, path: href(locale, 'organization', org.slug) }] : []),
      { name: r.title, path },
    ],
    dateModified: r.updatedAt,
  })

  return (
    <>
      <JsonLd data={ld} />
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">{d.kicker}</div>
          <h1>{r.title}</h1>
          <p>{statusLine(r, locale)}</p>
        </div>
        {org ? (
          <Link className="v5-btn" href={href(locale, 'organization', org.slug)}>
            {org.name}
          </Link>
        ) : null}
      </div>
      <div className="v6-document">
        <div className="v5-metadata">{[day(date, locale), r.typeText || docTypeLabel(r.docType, locale)].filter(Boolean).join(' · ')}</div>
        {r.summary ? (
          <section id="doc-section-summary" className="v6-doc-section">
            <h2>{d.summary}</h2>
            {paragraphs(r.summary).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </section>
        ) : null}
        {showDetails ? (
          <section id="doc-section-details" className="v6-doc-section">
            <h2>{d.details}</h2>
            <Kv rows={rows} />
          </section>
        ) : null}
        {(r.sections ?? [])
          .filter((s) => s.title)
          .map((s) => (
            <section key={s.id ?? s.anchor} id={`doc-section-${s.anchor}`} className="v6-doc-section">
              <h2>{s.title}</h2>
              <p>{s.text || none}</p>
              <small>{d.evidence(s.title)}</small>
            </section>
          ))}
        {org ? (
          <Link className="v5-btn" href={`${href(locale, 'search')}?${new URLSearchParams({ q: org.name })}`}>
            {d.searchOrg}
          </Link>
        ) : null}
      </div>
      <DocSectionTarget />
    </>
  )
}
