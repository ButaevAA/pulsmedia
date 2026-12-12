/**
 * Public Data API: DB hujjati → ochiq JSON (sof funksiyalar, Payload chaqiruvlarisiz; vitest to‘g‘ridan-to‘g‘ri sinaydi).
 *
 * Qoida: har maydon aniq ro‘yxat bilan ko‘chiriladi (whitelist), hujjat hech qachon yoyilmaydi (`...doc` yo‘q).
 * Tahririyat ma’lumotlari (foydalanuvchilar, email, editorialReview, readiness, override izohlari, audit, SEO/GEO ballari,
 * qoralamalar, ichki eslatmalar) chiqmaydi. Sanalar — ISO 8601 (+05:00, Asia/Samarkand), kunlik sanalar — YYYY-MM-DD.
 */
import type { Article, Author, DatasetVersion, Organization, Regulation, Section, Source, Topic } from '@/payload-types'

import { LICENSE_URL, type DataSet } from '../data-core'
import { getArticleDictionary } from '../dict-article'
import { toIsoWithOffset, type Locale } from '../i18n'
import { absUrl, articleDates, correctionOf, isoDay, publicFacts, publicSources } from '../markdown'
import { legalForceOf } from '../regulations'
import { articleHref, href } from '../routes'

const rel = <T>(v: unknown): T | null => (v && typeof v === 'object' ? (v as T) : null)
const rels = <T>(v: unknown): T[] => (Array.isArray(v) ? (v.map((x) => rel<T>(x)).filter(Boolean) as T[]) : [])
const str = (v: string | null | undefined): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const site = (s: string) => s.replace(/\/+$/, '')

/** To‘liq vaqt (ISO 8601, +05:00). */
export function isoTime(value: string | null | undefined): string | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : toIsoWithOffset(d)
}

/** Kun (YYYY-MM-DD, Asia/Samarkand). */
export const isoDate = (value: string | null | undefined): string | null => isoDay(value)

export const EDITORIAL_AUTHOR_SLUG = 'puls-tahririyati'

// ——— Bog‘liq yozuvlar ———

export type EntityRef = { id: number; slug: string; name: string; url: string }

export function entityRef(o: Organization | null | undefined, locale: Locale, siteUrl: string): EntityRef | null {
  if (!o || typeof o !== 'object' || !o.slug) return null
  return { id: o.id, slug: o.slug, name: o.name ?? o.slug, url: site(siteUrl) + href(locale, 'organization', o.slug) }
}

export type SourceOut = { title: string | null; url: string; publisher: string | null; date: string | null }

/** Manbalar kolleksiyasi yozuvi → ochiq manba (notes, lastCheckedAt, ichki maydonlar chiqmaydi). */
export function sourceDoc(s: Source | null | undefined, siteUrl: string): SourceOut | null {
  if (!s || typeof s !== 'object' || !s.url) return null
  return { title: str(s.title), url: absUrl(s.url, site(siteUrl)), publisher: str(s.name), date: isoDate(s.documentDate) }
}

const sourceUrlOf = (v: unknown, siteUrl: string) => sourceDoc(rel<Source>(v), siteUrl)?.url ?? null

// ——— Maqola ———

function articleBase(a: Article, locale: Locale, siteUrl: string) {
  const s = site(siteUrl)
  const section = rel<Section>(a.section)
  const canonical = s + articleHref(locale, section?.key, a.slug)
  const { published, modified } = articleDates(a, locale)
  const authors = rels<Author>(a.authors).map((x) => ({ name: x.name, url: s + href(locale, 'authors', x.slug) }))
  return {
    id: a.id,
    type: 'article' as const,
    lang: locale,
    slug: a.slug ?? null,
    title: a.title ?? '',
    lead: a.lead ?? null,
    section: section ? { key: section.key, name: section.name } : null,
    format: a.format ?? null,
    is_premium: !!a.isPremium,
    published_at: published,
    modified_at: modified,
    updated_at: isoTime(a.updatedAt),
    // ArticleView byline’i kabi: muallif bo‘lmasa — tahririyat.
    authors: authors.length ? authors : [{ name: getArticleDictionary(locale).editorialLabel, url: s + href(locale, 'authors', EDITORIAL_AUTHOR_SLUG) }],
    topics: rels<Topic>(a.topics).map((t) => ({ slug: t.slug, name: t.name, url: s + href(locale, 'topic', t.slug) })),
    entities: rels<Organization>(a.organizations)
      .map((o) => entityRef(o, locale, siteUrl))
      .filter((x): x is EntityRef => !!x),
    canonical_url: canonical,
    // Maqola matni shu manzilda Markdown sifatida: `Accept: text/markdown` sarlavhasi bilan so‘rang.
    markdown_url: canonical,
  }
}

/** Ro‘yxat uchun qisqa ko‘rinish (faktlar, asosiy fikrlar va matnsiz). */
export function articleSummary(a: Article, locale: Locale, siteUrl: string) {
  return articleBase(a, locale, siteUrl)
}

export function articleDetail(a: Article, locale: Locale, siteUrl: string) {
  const s = site(siteUrl)
  return {
    ...articleBase(a, locale, siteUrl),
    key_points: (a.keyPoints ?? []).map((k) => (k.text ?? '').replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean),
    facts: publicFacts(a).map((f) => ({
      label: f.claim ?? '',
      value: num(f.value),
      unit: str(f.unit),
      currency: str(f.currency),
      period: str(f.period),
      source_url: f.sourceUrl ? absUrl(f.sourceUrl, s) : sourceUrlOf(f.sourceRef, s),
      locator: str(f.locator),
    })),
    sources: publicSources(a).map((src) => {
      const ref = rel<Source>(src.ref)
      return { title: str(ref?.title), url: absUrl(src.url, s), publisher: str(src.name) ?? str(ref?.name), date: isoDate(src.publishedAt) }
    }),
    correction: correctionOf(a),
  }
}

// ——— Tashkilot (entity) ———

export function entitySummary(o: Organization, locale: Locale, siteUrl: string) {
  return {
    id: o.id,
    type: 'entity' as const,
    lang: locale,
    slug: o.slug,
    name: o.name,
    short_name: str(o.brandName),
    entity_type: o.type,
    description: str(o.description),
    canonical_url: site(siteUrl) + href(locale, 'organization', o.slug),
    updated_at: isoTime(o.profileUpdatedAt || o.updatedAt),
  }
}

export function entityDetail(o: Organization, locale: Locale, siteUrl: string) {
  const s = site(siteUrl)
  const id = o.identifiers ?? {}
  const lic = o.license ?? {}
  const hasLicense = !!(str(lic.number) || lic.issuedAt || (lic.status && lic.status !== 'unknown'))
  const ps = o.paymentSystem ?? {}
  const hasPs = o.type === 'payments' && !!(rel(ps.operator) || str(ps.rails) || ps.useCases?.length || ps.fees?.length)
  return {
    ...entitySummary(o, locale, siteUrl),
    legal_name: str(o.legalName),
    aliases: (o.aliases ?? []).map((a) => str(a.value)).filter((x): x is string => !!x),
    status: str(o.status),
    country: str(o.country),
    website: str(o.website),
    identifiers: { inn: str(id.inn), swift: str(id.swift), cbu_code: str(id.cbuCode), lei: str(id.lei) },
    license: hasLicense ? { number: str(lic.number), issued_at: isoDate(lic.issuedAt), status: lic.status ?? null, source_url: sourceUrlOf(lic.sourceRef, s) } : null,
    regulator: entityRef(rel<Organization>(o.regulator), locale, s),
    // Faqat tasdiqlangan egalik qatorlari (sahifadagi kabi).
    ownership: (o.ownership ?? [])
      .filter((r) => r.verified === true)
      .map((r) => ({
        owner_name: str(r.ownerName) ?? rel<Organization>(r.ownerOrganization)?.name ?? null,
        owner: entityRef(rel<Organization>(r.ownerOrganization), locale, s),
        share: num(r.share),
        as_of: isoDate(r.asOf),
        source_url: sourceUrlOf(r.sourceRef, s),
      })),
    relationships: (o.relationships ?? []).flatMap((r) => {
      const target = entityRef(rel<Organization>(r.target), locale, s)
      return target ? [{ type: r.type, target, since: isoDate(r.since), source_url: sourceUrlOf(r.sourceRef, s) }] : []
    }),
    services: (o.services ?? []).map((x) => str(x.value)).filter((x): x is string => !!x),
    payment_system: hasPs
      ? {
          operator: entityRef(rel<Organization>(ps.operator), locale, s),
          rails: str(ps.rails),
          use_cases: (ps.useCases ?? []).map((x) => str(x.value)).filter((x): x is string => !!x),
          fees: (ps.fees ?? []).map((f) => ({
            description: f.description,
            amount: num(f.amount),
            currency: str(f.currency),
            effective_from: isoDate(f.effectiveFrom),
            source_url: sourceUrlOf(f.sourceRef, s),
          })),
        }
      : null,
    sources: rels<Source>(o.sources)
      .map((x) => sourceDoc(x, s))
      .filter((x): x is SourceOut => !!x),
  }
}

// ——— Puls Data ———

export type VersionInfo = Pick<DatasetVersion, 'id' | 'version' | 'status' | 'approvedAt'> | null

export function datasetSummary(ds: DataSet, locale: Locale, siteUrl: string) {
  return {
    id: ds.id,
    type: 'dataset' as const,
    lang: locale,
    slug: ds.slug,
    title: ds.name,
    description: ds.description || null,
    unit: ds.unit,
    currency: ds.currency ?? null,
    frequency: ds.periodType,
    license: ds.license ?? 'cc-by-4.0',
    license_url: LICENSE_URL,
    canonical_url: site(siteUrl) + href(locale, 'data', ds.slug),
    updated_at: isoTime(ds.updatedAt),
  }
}

export function datasetDetail(ds: DataSet, version: VersionInfo, locale: Locale, siteUrl: string, apiBase: string) {
  const s = site(siteUrl)
  const approved = version && version.status === 'approved' ? version : null
  return {
    ...datasetSummary(ds, locale, siteUrl),
    standard: ds.standard || null,
    method: ds.method || null,
    coverage: ds.coverage || null,
    limitations: ds.limitations || null,
    is_sample: ds.isSample,
    periods: ds.years,
    entities: ds.series.map((x) => ({ slug: x.slug, name: x.name })),
    current_version: approved ? { id: approved.id, number: approved.version ?? null, published_at: isoTime(approved.approvedAt) } : null,
    sources: ds.doc ? [{ title: ds.doc.title, url: ds.doc.url ? absUrl(ds.doc.url, s) : null, publisher: null, date: isoDate(ds.doc.date), status: ds.doc.status || null }] : [],
    csv_url: `${s}/${locale}/data/${encodeURIComponent(ds.slug)}/${encodeURIComponent(ds.slug)}.csv`,
    json_url: `${s}/${locale}/data/${encodeURIComponent(ds.slug)}/${encodeURIComponent(ds.slug)}.json`,
    observations_url: `${site(apiBase)}/api/v1/datasets/${encodeURIComponent(ds.slug)}/observations/?lang=${locale}`,
  }
}

export type ObservationInput = {
  entity: { id: number; slug: string; name: string }
  period: string
  value: number | null | undefined
  unit: string
  currency: string | null
  source: Source | null
  locator: string | null | undefined
  note: string | null | undefined
}

/** Kuzatuv: noma’lum qiymat null bo‘lib qoladi (hech qachon 0 emas). */
export function observationOut(o: ObservationInput, siteUrl: string) {
  return {
    entity: { id: o.entity.id, slug: o.entity.slug, name: o.entity.name },
    period: o.period,
    value: num(o.value),
    unit: o.unit,
    currency: o.currency ?? null,
    source_url: sourceDoc(o.source, siteUrl)?.url ?? null,
    locator: str(o.locator),
    note: str(o.note),
  }
}

// ——— Hujjatlar va regulyatsiya ———

export function regulationSummary(r: Regulation, locale: Locale, siteUrl: string, now: Date = new Date()) {
  const s = site(siteUrl)
  return {
    id: r.id,
    type: 'regulation' as const,
    lang: locale,
    slug: r.slug,
    title: r.title,
    doc_type: r.docType,
    status: r.status,
    legal_force: legalForceOf(r, now) ?? null,
    issuer: entityRef(rel<Organization>(r.issuer), locale, s),
    number: str(r.officialId),
    adopted_at: isoDate(r.adoptedAt),
    published_at: isoDate(r.publishedAt),
    effective_at: isoDate(r.effectiveAt),
    expires_at: isoDate(r.expiresAt),
    source_url: r.originalUrl ? absUrl(r.originalUrl, s) : sourceUrlOf(r.sourceRef, s),
    canonical_url: s + href(locale, 'document', r.slug),
    updated_at: isoTime(r.updatedAt),
  }
}

export function regulationDetail(r: Regulation, locale: Locale, siteUrl: string, now: Date = new Date()) {
  const s = site(siteUrl)
  return {
    ...regulationSummary(r, locale, siteUrl, now),
    summary: str(r.summary),
    sections: (r.sections ?? []).map((x) => ({ anchor: x.anchor, title: x.title, text: str(x.text) })),
    affected_entities: rels<Organization>(r.affectedEntities)
      .map((o) => entityRef(o, locale, s))
      .filter((x): x is EntityRef => !!x),
    source: sourceDoc(rel<Source>(r.sourceRef), s),
  }
}

// ——— Qidiruv ———

export type SearchItemInput = { type: string; title: string; desc: string; url: string; at: string; entities: string[] }

export function searchResultOut(x: SearchItemInput, siteUrl: string) {
  const s = site(siteUrl)
  return { type: x.type, title: x.title, description: x.desc || null, url: /^https?:\/\//.test(x.url) ? x.url : s + x.url, date: x.at || null, entities: x.entities }
}
