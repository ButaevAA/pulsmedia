import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'

import { getEntitiesDictionary } from '@/lib/dict-entities'
import { formatDate } from '@/lib/format'
import type { Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'
import type { Organization } from '@/payload-types'

/**
 * Bilimlar bazasi qatorlari V26 “Profil” blokidagi `dl.v6-kv` ichida (yangi vizual blok yo‘q).
 * Faqat to‘ldirilgan qiymatlar; egalik — faqat tasdiqlangan qatorlar (public o‘qishda hook ham filtrlaydi).
 */

type Ref = Pick<Organization, 'id' | 'slug' | 'name'>
export type OrgNames = Map<number, Ref>

const day = (v: string | null | undefined, locale: Locale) => (v ? formatDate(new Date(v), locale) : '')
const idOf = (v: unknown): number | null => (typeof v === 'number' ? v : v && typeof v === 'object' ? ((v as { id?: number }).id ?? null) : null)

/** Sahifadagi tashkilot havolasi uchun nom (shu tilda bo‘lmasa — o‘zbekchasi `names` dan). */
function orgRef(v: unknown, names: OrgNames): Ref | null {
  const id = idOf(v)
  if (id == null) return null
  const own = v && typeof v === 'object' ? (v as Ref) : null
  const name = own?.name || names.get(id)?.name
  const slug = own?.slug || names.get(id)?.slug
  return name && slug ? { id, slug, name } : null
}

/** Tashkilotlar havolalari, vergul bilan. */
function OrgLinks({ refs, locale }: { refs: Ref[]; locale: Locale }) {
  return (
    <>
      {refs.map((r, i) => (
        <Fragment key={r.id}>
          {i ? ', ' : null}
          <Link href={href(locale, 'organization', r.slug)}>{r.name}</Link>
        </Fragment>
      ))}
    </>
  )
}

/** Barcha bog‘langan tashkilot ID’lari (shu tilda nomi yo‘qlarini o‘zbekchasi bilan to‘ldirish uchun). */
export function relatedOrgIds(o: Organization): number[] {
  const ids = [
    o.regulator,
    o.paymentSystem?.operator,
    ...(o.relationships ?? []).map((r) => r.target),
    ...(o.ownership ?? []).filter((r) => r.verified).map((r) => r.ownerOrganization),
  ]
    .map(idOf)
    .filter((x): x is number => x != null)
  return [...new Set(ids)]
}

function countryName(code: string, locale: Locale): string {
  try {
    const name = new Intl.DisplayNames([locale], { type: 'region' }).of(code)
    return name ? name.replace(/ʻ/g, '‘') : code
  } catch {
    return code
  }
}

export function entityFactRows(o: Organization, locale: Locale, names: OrgNames): { key: string; label: string; value: ReactNode }[] {
  const d = getEntitiesDictionary(locale)
  const rows: { key: string; label: string; value: ReactNode }[] = []
  const push = (key: string, label: string, value: ReactNode) => {
    if (value !== null && value !== undefined && value !== '') rows.push({ key, label, value })
  }

  push('legalName', d.legalName, o.legalName)
  if (o.brandName && o.brandName !== o.name) push('brandName', d.brandName, o.brandName)
  if (o.country) push('country', d.country, countryName(o.country, locale))

  const lic = o.license ?? {}
  const licStatus = lic.status && lic.status !== 'unknown' ? d.licenseStatus[lic.status] : ''
  const licText = [lic.number ? `№ ${lic.number}` : '', lic.issuedAt ? d.licenseIssued(day(lic.issuedAt, locale)) : '', licStatus].filter(Boolean).join(' · ')
  push('license', d.license, licText)

  // Regulyator: alohida maydon + “regulated-by” aloqalari, takrorlarsiz.
  const regulators = [orgRef(o.regulator, names), ...(o.relationships ?? []).filter((r) => r.type === 'regulated-by').map((r) => orgRef(r.target, names))].filter(
    (r, i, a): r is Ref => !!r && a.findIndex((x) => x?.id === r.id) === i,
  )
  if (regulators.length) push('regulator', d.regulator, <OrgLinks refs={regulators} locale={locale} />)

  const owners = (o.ownership ?? []).filter((r) => r.verified === true)
  if (owners.length) {
    push(
      'owners',
      d.owners,
      owners.map((r, i) => {
        const org = orgRef(r.ownerOrganization, names)
        const extra = [r.share != null ? `${r.share.toLocaleString(locale === 'en' ? 'en-GB' : locale)}%` : '', r.asOf ? d.asOf(day(r.asOf, locale)) : ''].filter(Boolean).join(', ')
        if (!org && !r.ownerName) return null
        return (
          <Fragment key={r.id ?? i}>
            {i ? '; ' : null}
            {org ? <Link href={href(locale, 'organization', org.slug)}>{org.name}</Link> : r.ownerName}
            {extra ? ` (${extra})` : null}
          </Fragment>
        )
      }),
    )
  }

  for (const kind of ['parent', 'subsidiary', 'partner', 'operator', 'other'] as const) {
    const refs = (o.relationships ?? [])
      .filter((r) => r.type === kind)
      .map((r) => orgRef(r.target, names))
      .filter((r, i, a): r is Ref => !!r && a.findIndex((x) => x?.id === r.id) === i)
    if (refs.length) push(`rel-${kind}`, d.relations[kind], <OrgLinks refs={refs} locale={locale} />)
  }

  const services = (o.services ?? []).map((s) => s.value).filter(Boolean)
  if (services.length) push('services', d.services, services.join(', '))

  const ps = o.paymentSystem
  if (o.type === 'payments' && ps) {
    const operator = orgRef(ps.operator, names)
    if (operator) push('operator', d.operator, <OrgLinks refs={[operator]} locale={locale} />)
    push('rails', d.rails, ps.rails)
    const useCases = (ps.useCases ?? []).map((u) => u.value).filter(Boolean)
    if (useCases.length) push('useCases', d.useCases, useCases.join(', '))
    const fees = (ps.fees ?? [])
      .filter((f) => f.description)
      .map((f) => [f.description, f.amount != null ? `${f.amount}${f.currency ? (f.currency === '%' ? '%' : ` ${f.currency}`) : ''}` : '', f.effectiveFrom ? d.feeFrom(day(f.effectiveFrom, locale)) : ''].filter(Boolean).join(' — '))
    if (fees.length) push('fees', d.fees, fees.join('; '))
  }

  const ids = o.identifiers ?? {}
  push('inn', d.inn, ids.inn)
  push('swift', d.swift, ids.swift)
  push('cbuCode', d.cbuCode, ids.cbuCode)
  push('lei', d.lei, ids.lei)
  return rows
}

/** `dl.v6-kv` ichidagi qatorlar (V26 kv(): `<div><dt/><dd/></div>`). */
export function EntityFacts({ rows }: { rows: { key: string; label: string; value: ReactNode }[] }) {
  return (
    <>
      {rows.map((r) => (
        <div key={r.key}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </>
  )
}
