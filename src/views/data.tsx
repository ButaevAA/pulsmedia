import type { Metadata } from 'next'

import { DataMissing, DataPage } from '@/components/data/DataPage'
import { getDataDictionary } from '@/lib/dict-data'
import { getDatasets, selectData, type DataQuery } from '@/lib/datasets'
import type { Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { ViewProps } from './types'

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

/** Forma (GET) parametrlari: dataset, entities (bir necha yoki vergul bilan), from, to, compare. */
export function parseDataQuery(sp: ViewProps['searchParams']): DataQuery & { dataset?: string } {
  const raw = sp.entities
  const submitted = raw !== undefined || sp.from !== undefined || sp.to !== undefined
  const entities = raw === undefined ? (submitted ? [] : null) : (Array.isArray(raw) ? raw : [raw]).flatMap((v) => v.split(',')).filter(Boolean)
  return { dataset: first(sp.dataset), entities, from: first(sp.from) ?? null, to: first(sp.to) ?? null, compare: first(sp.compare) ?? null }
}

/** Puls Data (V26 #/data): birinchi to‘plam yoki ?dataset= bo‘yicha tanlov. */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const d = getDataDictionary(locale)
  return pageMetadata({ locale, path: href(locale, 'data'), title: d.title, description: d.metaDesc, languages: hreflangs((l) => href(l, 'data')) })
}

export async function View({ locale, searchParams }: ViewProps) {
  const d = getDataDictionary(locale)
  const all = await getDatasets(locale)
  const q = parseDataQuery(searchParams)
  const ds = q.dataset ? all.find((x) => x.slug === q.dataset) : all[0]
  if (!ds) return <DataMissing locale={locale} all={all} message={all.length ? d.notFound : d.empty} />
  return <DataPage locale={locale} ds={ds} all={all} sel={selectData(ds, all, q)} />
}
