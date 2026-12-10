'use client'

import Link from 'next/link'
import { type ReactNode, useEffect, useState } from 'react'

import { getReaderDictionary } from '@/lib/dict-reader'
import type { Locale } from '@/lib/i18n'
import { loadSavedRows } from '@/lib/reader-actions'
import { href } from '@/lib/routes'
import { useSaved } from '@/lib/saved'

/** V26 saved(): brauzerda saqlangan ID’lar bo‘yicha qatorlar; ro‘yxat bo‘sh bo‘lsa — bo‘sh holat. */
export function SavedList({ locale }: { locale: Locale }) {
  const t = getReaderDictionary(locale)
  const ids = useSaved()
  const key = ids.join(',')
  const [rows, setRows] = useState<{ key: string; items: { id: string; node: ReactNode }[] } | null>(null)

  useEffect(() => {
    if (!key) return
    let alive = true
    loadSavedRows(locale, key.split(','))
      .then((items) => alive && setRows({ key, items }))
      .catch(() => alive && setRows({ key, items: [] }))
    return () => {
      alive = false
    }
  }, [key, locale])

  // Olib tashlangan material darhol yo‘qoladi (server javobini kutmasdan).
  const visible = (rows?.items ?? []).filter((x) => ids.includes(x.id))
  if (ids.length && !rows) return null
  if (visible.length) return <>{visible.map((x) => x.node)}</>
  return (
    <div className="v5-empty">
      <strong>{t.savedEmptyTitle}</strong>
      {t.savedEmptyText}
      <div className="v5-space">
        <Link className="v5-btn" href={href(locale)}>
          {t.browse}
        </Link>
      </div>
    </div>
  )
}
