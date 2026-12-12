/**
 * Public Data API so‘rov parametrlarini qat’iy tekshirish (sof modul).
 * Noma’lum parametr, takrorlangan parametr, noto‘g‘ri qiymat — 400 (jim e’tiborsiz qoldirilmaydi).
 */
import { locales, type Locale } from '../i18n'

import { badRequest } from './respond'

export const MAX_QUERY_LENGTH = 2000
export const DEFAULT_LIMIT = 20
export const MAX_LIMIT = 100

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export type Pagination = { page: number; limit: number }

export class Params {
  private readonly sp: URLSearchParams

  constructor(
    url: URL | string,
    readonly allowed: readonly string[],
    /** Bir necha marta berilishi mumkin bo‘lgan parametrlar (masalan, entity). */
    repeatable: readonly string[] = [],
  ) {
    const u = typeof url === 'string' ? new URL(url) : url
    const raw = u.search.replace(/^\?/, '')
    if (raw.length > MAX_QUERY_LENGTH) throw badRequest(`Query string too long (max ${MAX_QUERY_LENGTH} characters).`)
    this.sp = u.searchParams
    const keys = [...new Set(this.sp.keys())]
    const unknown = keys.filter((k) => !allowed.includes(k))
    if (unknown.length) throw badRequest(`Unknown query parameter(s): ${unknown.join(', ')}.`, { unknown, allowed })
    const repeated = keys.filter((k) => !repeatable.includes(k) && this.sp.getAll(k).length > 1)
    if (repeated.length) throw badRequest(`Query parameter(s) given more than once: ${repeated.join(', ')}.`, { repeated })
  }

  /** Bitta qiymat; bo‘sh qator — berilmagan. */
  get(name: string): string | null {
    const v = this.sp.get(name)
    return v === null || v.trim() === '' ? null : v.trim()
  }

  lang(): Locale {
    const v = this.get('lang')
    if (v === null) return 'uz'
    if (!(locales as readonly string[]).includes(v)) throw badRequest(`Invalid lang: expected one of ${locales.join(', ')}.`, { param: 'lang', allowed: locales })
    return v as Locale
  }

  private int(name: string, def: number, min: number, max: number): number {
    const v = this.get(name)
    if (v === null) return def
    if (!/^\d{1,9}$/.test(v)) throw badRequest(`Invalid ${name}: expected an integer between ${min} and ${max}.`, { param: name })
    const n = Number(v)
    if (n < min || n > max) throw badRequest(`Invalid ${name}: expected an integer between ${min} and ${max}.`, { param: name })
    return n
  }

  pagination(): Pagination {
    return { page: this.int('page', 1, 1, 100000), limit: this.int('limit', DEFAULT_LIMIT, 1, MAX_LIMIT) }
  }

  /** YYYY-MM-DD (haqiqiy kalendar sanasi). */
  date(name: string): string | null {
    const v = this.get(name)
    if (v === null) return null
    const d = new Date(`${v}T00:00:00Z`)
    if (!DATE_RE.test(v) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw badRequest(`Invalid ${name}: expected a date in YYYY-MM-DD format.`, { param: name })
    return v
  }

  /** from ≤ to (ikkalasi berilgan bo‘lsa). */
  dateRange(): { from: string | null; to: string | null } {
    const from = this.date('from')
    const to = this.date('to')
    if (from && to && from > to) throw badRequest('Invalid range: from is after to.', { param: 'from' })
    return { from, to }
  }

  oneOf<T extends string>(name: string, values: readonly T[]): T | null {
    const v = this.get(name)
    if (v === null) return null
    if (!(values as readonly string[]).includes(v)) throw badRequest(`Invalid ${name}: expected one of ${values.join(', ')}.`, { param: name, allowed: values })
    return v as T
  }

  /** Matn (uzunlik chegarasi bilan). */
  text(name: string, opts: { min?: number; max: number; required?: boolean }): string | null {
    const v = this.get(name)
    if (v === null) {
      if (opts.required) throw badRequest(`Missing required parameter: ${name}.`, { param: name })
      return null
    }
    const len = [...v].length
    if (len < (opts.min ?? 1) || len > opts.max) throw badRequest(`Invalid ${name}: expected ${opts.min ?? 1}–${opts.max} characters.`, { param: name })
    return v
  }

  /** ASCII slug (tashkilot, mavzu). */
  slug(name: string): string | null {
    const v = this.get(name)
    if (v === null) return null
    if (!/^[a-z0-9][a-z0-9-]{0,99}$/.test(v)) throw badRequest(`Invalid ${name}: expected a lowercase ASCII slug.`, { param: name })
    return v
  }

  /** Takrorlanadigan yoki vergul bilan ajratilgan sluglar. */
  slugList(name: string): string[] {
    const out = this.sp
      .getAll(name)
      .flatMap((v) => v.split(','))
      .map((s) => s.trim())
      .filter(Boolean)
    const bad = out.filter((s) => !/^[a-z0-9][a-z0-9-]{0,99}$/.test(s))
    if (bad.length) throw badRequest(`Invalid ${name}: expected lowercase ASCII slugs.`, { param: name, invalid: bad })
    if (out.length > 50) throw badRequest(`Too many values for ${name} (max 50).`, { param: name })
    return [...new Set(out)]
  }
}

/** Yo‘ldagi ID: musbat butun son yoki (ruxsat bo‘lsa) slug. */
export function parseId(raw: string, allowSlug: boolean): { id: number } | { slug: string } {
  const v = decodeURIComponent(raw)
  if (/^[1-9]\d{0,9}$/.test(v)) return { id: Number(v) }
  if (allowSlug && /^[a-z0-9][a-z0-9-]{0,199}$/.test(v)) return { slug: v }
  throw badRequest(allowSlug ? 'Invalid id: expected a numeric id or a slug.' : 'Invalid id: expected a positive integer.')
}

export function pageMeta(p: Pagination, total: number) {
  return { page: p.page, limit: p.limit, total, total_pages: Math.ceil(total / p.limit) }
}

/** Xotiradagi ro‘yxatni sahifalash. */
export function paginate<T>(items: readonly T[], p: Pagination): { items: T[]; meta: ReturnType<typeof pageMeta> } {
  const start = (p.page - 1) * p.limit
  return { items: items.slice(start, start + p.limit), meta: pageMeta(p, items.length) }
}
