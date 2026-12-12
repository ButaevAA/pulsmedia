import type { Metadata } from 'next'

import { SavedList } from '@/components/reader/SavedList'
import { getReaderDictionary } from '@/lib/dict-reader'
import type { Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'
import { hreflangs, pageMetadata } from '@/lib/seo'

import type { ViewProps } from './types'

/** Saqlanganlar (V26 #/saved). Ro‘yxat faqat shu brauzerda (localStorage), shuning uchun noindex. */
export async function metadata(locale: Locale): Promise<Metadata | null> {
  const t = getReaderDictionary(locale)
  return pageMetadata({ locale, path: href(locale, 'saved'), title: t.savedTitle, description: t.savedDesc, languages: hreflangs((l) => href(l, 'saved')), noindex: true })
}

export async function View({ locale }: ViewProps) {
  const t = getReaderDictionary(locale)
  return (
    <>
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">puls.</div>
          <h1>{t.savedTitle}</h1>
          <p>{t.savedDesc}</p>
        </div>
      </div>
      <SavedList locale={locale} />
    </>
  )
}
