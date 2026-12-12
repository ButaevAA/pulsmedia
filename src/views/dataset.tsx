import type { Metadata } from 'next'

import { DataPage } from '@/components/data/DataPage'
import { getDataDictionary } from '@/lib/dict-data'
import { getDataset, getDatasets, selectData } from '@/lib/datasets'
import type { Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { SlugViewProps } from './types'

/** Puls Data to‘plami sahifasi (V26 #/data/:id). ISR: tanlov formasi /data/?… ga yuboradi. */
export async function metadata(locale: Locale, slug: string): Promise<Metadata | null> {
  const ds = await getDataset(locale, slug)
  if (!ds) return null
  const d = getDataDictionary(locale)
  return pageMetadata({
    locale,
    path: href(locale, 'data', ds.slug),
    title: ds.seoTitle || `${ds.name} · ${d.title}`,
    description: ds.seoDescription || ds.description || d.metaDesc,
    languages: hreflangs((l) => href(l, 'data', ds.slug)),
  })
}

export async function View({ locale, slug }: SlugViewProps) {
  const all = await getDatasets(locale)
  const ds = all.find((x) => x.slug === slug)
  if (!ds) return null
  return <DataPage locale={locale} ds={ds} all={all} sel={selectData(ds, all)} />
}
