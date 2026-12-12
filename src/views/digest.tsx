import type { Metadata } from 'next'
import { draftMode } from 'next/headers'

import { DigestEditionView } from '@/components/digest/DigestEditionView'
import { LivePreviewRefresh } from '@/components/site/LivePreviewRefresh'
import { getDigestDictionary } from '@/lib/dict-digest'
import { isValidDate } from '@/lib/digest-readiness'
import { getEdition, getLatestEdition } from '@/lib/digests'
import { formatDate } from '@/lib/format'
import type { Locale } from '@/lib/i18n'
import { digestHref, digestKindForSegment, type DigestKind } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'
import type { Digest } from '@/payload-types'

import type { SlugViewProps } from './types'

/**
 * Nashr sahifasi: sarlavha sana bilan (har nashr o‘z sarlavhasi; takror title bo‘lmasin), hreflang — nashr qilingan tillar.
 * `latest` — /{til}/dayjest/{tur}/ (doimiy manzil, V26 kabi sarlavha “Tongi Puls”).
 */
function editionMeta(locale: Locale, kind: DigestKind, date: string, edition: Digest | null, latest = false): Promise<Metadata> {
  const t = getDigestDictionary(locale)
  const title = latest ? t.kinds[kind] : `${t.kinds[kind]} · ${formatDate(new Date(`${date}T12:00:00+05:00`), locale)}`
  const first = edition?.items?.[0]?.title
  const live = edition ? (edition.liveLocales ?? []) : null
  return pageMetadata({
    locale,
    path: latest ? digestHref(locale, kind) : digestHref(locale, kind, date),
    title,
    description: first ? `${t.editionDesc} ${first}` : t.editionDesc,
    languages: hreflangs((l) => (latest ? digestHref(l, kind) : digestHref(l, kind, date)), latest ? null : live),
    // Nashr bo‘lmagan sana sahifasi indekslanmaydi (bo‘sh holat).
    noindex: !edition,
  })
}

/** /{til}/dayjest/{tur}/ — shu turdagi eng so‘nggi nashr (V26 #/digest/morning). */
export async function metadata(locale: Locale, slug: string): Promise<Metadata | null> {
  const kind = digestKindForSegment(locale, slug)
  if (!kind) return null
  const edition = await getLatestEdition(locale, kind)
  return editionMeta(locale, kind, edition?.date ?? '', edition, true)
}

export async function View({ locale, slug }: SlugViewProps) {
  const kind = digestKindForSegment(locale, slug)
  if (!kind) return null
  const edition = await getLatestEdition(locale, kind)
  return <DigestEditionView locale={locale} kind={kind} date={edition?.date ?? ''} edition={edition} />
}

/** /{til}/dayjest/{tur}/{YYYY-MM-DD}/ — aniq nashr (V26 #/digest/morning/2026-11-28). */
export async function editionMetadata(locale: Locale, slug: string, date: string): Promise<Metadata | null> {
  const kind = digestKindForSegment(locale, slug)
  if (!kind || !isValidDate(date)) return null
  const { isEnabled } = await draftMode()
  return editionMeta(locale, kind, date, await getEdition(locale, kind, date, isEnabled))
}

export async function EditionView({ locale, slug, date }: { locale: Locale; slug: string; date: string }) {
  const kind = digestKindForSegment(locale, slug)
  if (!kind || !isValidDate(date)) return null
  const { isEnabled } = await draftMode()
  const edition = await getEdition(locale, kind, date, isEnabled)
  return (
    <>
      {isEnabled ? <LivePreviewRefresh /> : null}
      <DigestEditionView locale={locale} kind={kind} date={date} edition={edition} />
    </>
  )
}
