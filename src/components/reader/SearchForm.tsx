'use client'

import { useRouter } from 'next/navigation'
import type { FormEvent } from 'react'

import { getReaderDictionary } from '@/lib/dict-reader'
import type { Locale } from '@/lib/i18n'

type Option = [string, string]
export type SearchFormProps = {
  locale: Locale
  action: string
  values: { q: string; type: string; entity: string; from: string; to: string; category: string; genre: string; lang: string }
  entities: Option[]
  categories: Option[]
  genres: Option[]
}

/** V26 options(): bo‘sh qiymatli “Barchasi” + ro‘yxat. */
function Options({ items, empty }: { items: Option[]; empty: string }) {
  return (
    <>
      <option value="">{empty}</option>
      {items.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </>
  )
}

/** V26 #v6-search-form: GET forma; JS bo‘lsa bo‘sh maydonlar URL’ga qo‘shilmaydi. */
export function SearchForm({ locale, action, values, entities, categories, genres }: SearchFormProps) {
  const t = getReaderDictionary(locale)
  const router = useRouter()
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const q = new URLSearchParams()
    for (const [k, v] of new FormData(e.currentTarget)) if (String(v).trim()) q.set(k, String(v).trim())
    const qs = q.toString()
    router.push(qs ? `${action}?${qs}` : action)
  }
  const types: Option[] = (Object.keys(t.groups) as (keyof typeof t.groups)[]).map((k) => [k, t.groups[k]])
  const langs: Option[] = [
    ['uz', 'O‘zbekcha'],
    ['ru', 'Русский'],
    ['en', 'English'],
  ]
  return (
    <form id="v6-search-form" action={action} method="get" onSubmit={onSubmit} key={JSON.stringify(values)}>
      <div className="v5-searchform">
        <input className="v5-input" type="search" name="q" defaultValue={values.q} placeholder={t.searchPlaceholder} aria-label={t.searchLabel} />
        <button className="v5-btn v5-btn-primary" type="submit">
          {t.searchSubmit}
        </button>
      </div>
      <div className="v6-filtergrid">
        <label className="v5-field">
          {t.filterType}
          <select className="v5-select" name="type" defaultValue={values.type}>
            <Options items={types} empty={t.all} />
          </select>
        </label>
        <label className="v5-field">
          {t.filterEntity}
          <select className="v5-select" name="entity" defaultValue={values.entity}>
            <Options items={entities} empty={t.all} />
          </select>
        </label>
        <label className="v5-field">
          {t.filterFrom}
          <input className="v5-input" type="date" name="from" defaultValue={values.from} />
        </label>
        <label className="v5-field">
          {t.filterTo}
          <input className="v5-input" type="date" name="to" defaultValue={values.to} />
        </label>
        <label className="v5-field">
          {t.filterCategory}
          <select className="v5-select" name="category" defaultValue={values.category}>
            <Options items={categories} empty={t.all} />
          </select>
        </label>
        <label className="v5-field">
          {t.filterGenre}
          <select className="v5-select" name="genre" defaultValue={values.genre}>
            <Options items={genres} empty={t.all} />
          </select>
        </label>
        <label className="v5-field">
          {t.filterLang}
          <select className="v5-select" name="lang" defaultValue={values.lang}>
            <Options items={langs} empty={t.all} />
          </select>
        </label>
      </div>
    </form>
  )
}
