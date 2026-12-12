/**
 * Yagona JSON-LD generator (PLAN.md 7.2, Puls_SEO_GEO_Founder_Addon 7–8).
 *
 * Qoidalar:
 * - Entity @id lar barqaror va muhitdan mustaqil (`https://pulsnotes.uz/#...`); sahifa URL’lari esa SITE’dan.
 *   Entity ID (fragmentli) hech qachon sahifa canonical URL’i sifatida ishlatilmaydi va aksincha.
 * - Shaxs uch tilda bitta @id; har tildagi sahifa o‘z URL’iga ega.
 * - Barcha sanalar +05:00 (Asia/Samarkand) bilan (T8).
 * - Faqat ko‘rinadigan mazmun yoki CMSdagi tasdiqlangan ma’lumotdan; soxta maydon yo‘q.
 *
 * Bu modul sof (payload/next importisiz): vitest uni to‘g‘ridan-to‘g‘ri sinaydi.
 */
import type { Article, Author, Media, Organization, Section, SiteSetting } from '@/payload-types'

import { contentFormats } from './content'
import { toIsoWithOffset, type Locale } from './i18n'
import { docTypeLabels, isLegalAct, legalForceOf } from './regulations'
import { articleHref, FOUNDER_SLUG, href, TELEGRAM_URL } from './routes'

/** Sahifa URL’lari uchun asosiy manzil (prod: https://pulsnotes.uz). */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://pulsnotes.uz').replace(/\/$/, '')

/** Barqaror entity ID’lar uchun kanonik host (muhitga bog‘liq emas). */
export const ENTITY_ORIGIN = 'https://pulsnotes.uz'
export const ORG_ID = `${ENTITY_ORIGIN}/#organization`
export const WEBSITE_ID = `${ENTITY_ORIGIN}/#website`
export const FOUNDER_ID = `${ENTITY_ORIGIN}/#person-${FOUNDER_SLUG}`

/** Logotip CMSda yuklanmagan bo‘lsa: public/assets/puls-logo.jpg (1254×1254, asl logotip fayli). */
export const FALLBACK_LOGO = { path: '/assets/puls-logo.jpg', width: 1254, height: 1254 }

type Node = Record<string, unknown>
export type Graph = { '@context': 'https://schema.org'; '@graph': Node[] }

const ref = (id: string) => ({ '@id': id })
const abs = (path: string) => (/^https?:\/\//.test(path) ? path : SITE + path)
/** Fayl URL’i: Payload trailingSlash bilan `…/file.webp/` beradi (308 → `…/file.webp`); to‘g‘ridan-to‘g‘ri fayl manzili. */
export const fileUrl = (url: string) => url.replace(/(\.[a-z0-9]{2,5})\/(\?.*)?$/i, '$1$2')
const absFile = (url: string) => abs(fileUrl(url))
const rel = <T,>(v: unknown): T | null => (v && typeof v === 'object' ? (v as T) : null)
const uniq = (xs: (string | null | undefined)[]) => xs.filter((v, i, a): v is string => !!v && a.indexOf(v) === i)

/** ISO 8601, +05:00 ofset bilan (Asia/Samarkand). Bo‘sh yoki noto‘g‘ri qiymatda undefined. */
export function isoDate(value: string | Date | null | undefined): string | undefined {
  if (!value) return undefined
  const d = value instanceof Date ? value : new Date(value)
  return Number.isNaN(d.getTime()) ? undefined : toIsoWithOffset(d)
}

/** JSON-LD ni <script> ichiga xavfsiz joylash: `<` → <. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

const graph = (...nodes: (Node | null | undefined | false)[]): Graph => ({ '@context': 'https://schema.org', '@graph': nodes.filter(Boolean) as Node[] })

// ——— Shaxs va tashkilot ———

export const isEditorialAuthor = (a: Pick<Author, 'kind'>) => a.kind === 'organization'

/**
 * Muallifning barqaror @id’si (uch tilda bir xil):
 * tahririyat → tashkilot; CMSdagi jsonLdId; asoschi → #person-abdulla-butaev;
 * boshqa shaxslar → o‘z profil URL’i (asosiy til) + #person.
 */
export function authorId(a: Pick<Author, 'kind' | 'jsonLdId' | 'slug' | 'isFounder'>): string {
  if (isEditorialAuthor(a)) return ORG_ID
  if (a.jsonLdId) return a.jsonLdId
  if (a.isFounder || a.slug === FOUNDER_SLUG) return FOUNDER_ID
  return `${ENTITY_ORIGIN}${href('uz', 'authors', a.slug)}#person`
}

/** Person tugunini to‘liq ta’riflaydi (profil, asoschi, maqola mualliflari). */
export function personNode(a: Author, locale: Locale, extra: { description?: string; jobTitle?: string } = {}): Node {
  const photo = rel<Media>(a.photo)
  const sameAs = uniq((a.links ?? []).map((l) => l.url))
  const knowsAbout = uniq((a.expertise ?? []).map((e) => e.label))
  const jobTitle = a.role || extra.jobTitle
  return {
    '@type': 'Person',
    '@id': authorId(a),
    name: a.name,
    url: abs(href(locale, 'authors', a.slug)),
    ...(extra.description ? { description: extra.description } : {}),
    ...(jobTitle ? { jobTitle } : {}),
    ...(photo?.url ? { image: absFile(photo.url) } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(knowsAbout.length ? { knowsAbout } : {}),
    worksFor: ref(ORG_ID),
  }
}

export type OrgInput = {
  settings: Partial<SiteSetting> | null | undefined
  founder?: Author | null
  locale: Locale
}

/** puls. — NewsMediaOrganization. sameAs: SiteSettings.organizationSameAs + telegramUrl; alternateName faqat SiteSettings’dan (T13). */
export function organizationNode({ settings, founder, locale }: OrgInput): Node {
  const s = settings ?? {}
  const sameAs = uniq([s.telegramUrl || TELEGRAM_URL, ...(s.organizationSameAs ?? []).map((x) => x.url)])
  const alternateName = uniq((s.alternateNames ?? []).map((x) => x.value))
  const logo = rel<Media>(s.logo)
  const description = s.description || s.tagline
  return {
    '@type': 'NewsMediaOrganization',
    '@id': ORG_ID,
    name: s.siteName || 'puls.',
    url: `${SITE}/`,
    ...(alternateName.length ? { alternateName } : {}),
    ...(description ? { description } : {}),
    logo:
      logo?.url
        ? { '@type': 'ImageObject', url: absFile(logo.url), ...(logo.width ? { width: logo.width } : {}), ...(logo.height ? { height: logo.height } : {}) }
        : { '@type': 'ImageObject', url: abs(FALLBACK_LOGO.path), width: FALLBACK_LOGO.width, height: FALLBACK_LOGO.height },
    sameAs,
    ...(founder ? { founder: ref(authorId(founder)) } : {}),
    publishingPrinciples: abs(href(locale, 'policy')),
    correctionsPolicy: abs(href(locale, 'corrections')),
  }
}

export function websiteNode(settings: Partial<SiteSetting> | null | undefined): Node {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: `${SITE}/`,
    name: settings?.siteName || 'puls.',
    publisher: ref(ORG_ID),
    inLanguage: ['uz', 'ru', 'en'],
  }
}

/** Tashkilot + sayt + (havola qilingan) asoschi tugunlari. */
function identityNodes(input: OrgInput): Node[] {
  const founder = input.founder && !isEditorialAuthor(input.founder) ? input.founder : null
  return [organizationNode({ ...input, founder }), websiteNode(input.settings), founder ? personNode(founder, input.locale) : null].filter(Boolean) as Node[]
}

// ——— Sahifalar ———

export type Crumb = { name: string; path: string }

export function breadcrumbNode(pageUrl: string, crumbs: Crumb[]): Node {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${pageUrl}#breadcrumb`,
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(c.path) })),
  }
}

/** Bosh sahifa: WebPage + tashkilot + sayt + asoschi. */
export function homeGraph(input: OrgInput & { name?: string; description?: string }): Graph {
  const url = abs(href(input.locale))
  return graph(
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: input.name || input.settings?.siteName || 'puls.',
      ...(input.description ? { description: input.description } : {}),
      inLanguage: input.locale,
      isPartOf: ref(WEBSITE_ID),
      about: ref(ORG_ID),
    },
    ...identityNodes(input),
  )
}

/** “Puls haqida”: AboutPage + tashkilot + sayt + asoschi. */
export function aboutGraph(input: OrgInput & { name: string; description?: string; homeName: string }): Graph {
  const url = abs(href(input.locale, 'about'))
  return graph(
    {
      '@type': 'AboutPage',
      '@id': `${url}#webpage`,
      url,
      name: input.name,
      ...(input.description ? { description: input.description } : {}),
      inLanguage: input.locale,
      isPartOf: ref(WEBSITE_ID),
      about: ref(ORG_ID),
      breadcrumb: ref(`${url}#breadcrumb`),
    },
    breadcrumbNode(url, [
      { name: input.homeName, path: href(input.locale) },
      { name: input.name, path: href(input.locale, 'about') },
    ]),
    ...identityNodes(input),
  )
}

/** Bo‘lim, mavzu, tashkilot va boshqa ro‘yxatlar: CollectionPage + BreadcrumbList (+ qo‘shimcha tugunlar). */
export function collectionGraph(input: {
  locale: Locale
  path: string
  name: string
  description?: string
  crumbs: Crumb[]
  about?: string
  items?: { url: string; name?: string | null }[]
  extra?: Node[]
}): Graph {
  const url = abs(input.path)
  return graph(
    {
      '@type': 'CollectionPage',
      '@id': `${url}#webpage`,
      url,
      name: input.name,
      ...(input.description ? { description: input.description } : {}),
      inLanguage: input.locale,
      isPartOf: ref(WEBSITE_ID),
      ...(input.about ? { about: ref(input.about) } : {}),
      breadcrumb: ref(`${url}#breadcrumb`),
      ...(input.items?.length
        ? { mainEntity: { '@type': 'ItemList', itemListElement: input.items.slice(0, 10).map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(x.url), ...(x.name ? { name: x.name } : {}) })) } }
        : {}),
    },
    breadcrumbNode(url, input.crumbs),
    ...(input.extra ?? []),
  )
}

/** Muallif profili: ProfilePage, mainEntity — Person (yoki tahririyat uchun tashkilot) + tashkilot/sayt tugunlari. */
export function profileGraph(input: { author: Author; locale: Locale; role?: string; bio?: string; settings?: Partial<SiteSetting> | null; founder?: Author | null }): Graph {
  const { author: a, locale } = input
  const url = abs(href(locale, 'authors', a.slug))
  const editorial = isEditorialAuthor(a)
  const person = editorial ? null : personNode(a, locale, { description: input.bio, jobTitle: input.role })
  const identity = identityNodes({ settings: input.settings, founder: input.founder, locale }).filter((n) => editorial || n['@id'] !== authorId(a))
  return graph(
    {
      '@type': 'ProfilePage',
      '@id': `${url}#profilepage`,
      url,
      name: a.name,
      ...(input.bio ? { description: input.bio } : {}),
      inLanguage: locale,
      isPartOf: ref(WEBSITE_ID),
      ...(a.updatedAt ? { dateModified: isoDate(a.updatedAt) } : {}),
      mainEntity: ref(editorial ? ORG_ID : authorId(a)),
    },
    person,
    ...identity,
  )
}

// ——— Maqola ———

/**
 * Janr → schema.org turi: yangilik formatlari (news, digest, update) → NewsArticle, qolganlari → Article.
 * Manba: src/lib/content.ts (contentFormats[].schemaType) — CMS formatlari bilan bitta joyda.
 */
export const articleType = (format: Article['format']): string => contentFormats.find((f) => f.value === format)?.schemaType ?? 'Article'

type ImageObject = { '@type': 'ImageObject'; url: string; width?: number; height?: number }

/** Muqova: 16:9, 4:3, 1:1 variantlar (T4) va asl fayl. */
export function imageObjects(media: Media | null | undefined): ImageObject[] {
  if (!media) return []
  const out: ImageObject[] = []
  const push = (url: string | null | undefined, width?: number | null, height?: number | null) => {
    if (!url) return
    const u = absFile(url)
    if (out.some((x) => x.url === u)) return
    out.push({ '@type': 'ImageObject', url: u, ...(width ? { width } : {}), ...(height ? { height } : {}) })
  }
  const s = media.sizes
  push(s?.ratio16x9?.url, s?.ratio16x9?.width, s?.ratio16x9?.height)
  push(s?.ratio4x3?.url, s?.ratio4x3?.width, s?.ratio4x3?.height)
  push(s?.ratio1x1?.url, s?.ratio1x1?.width, s?.ratio1x1?.height)
  push(media.url, media.width, media.height)
  return out
}

export type ArticleJsonLdInput = {
  article: Article
  locale: Locale
  /** Bylinedagi mualliflar (ko‘rinadigan bilan bir xil). Bo‘sh — tahririyat (tashkilot). */
  authors: Author[]
  section?: Pick<Section, 'key' | 'name'> | null
  settings: Partial<SiteSetting> | null | undefined
  founder?: Author | null
  homeName: string
  /** Muqova bo‘lmasa (masalan SiteSettings.defaultOgImage). */
  fallbackImage?: Media | null
  /**
   * Premium material sahifada haqiqatan yopilgan bo‘lsa — yopilgan qismning CSS selektori (T5).
   * Berilmasa paywall markup qo‘shilmaydi (matn hammaga ochiq ko‘rsatilganda isAccessibleForFree=false yolg‘on bo‘ladi).
   */
  premiumSelector?: string | null
}

/** Maqola sahifasi: NewsArticle/Article + BreadcrumbList + tashkilot/sayt/mualliflar. */
export function articleGraph(input: ArticleJsonLdInput): Graph {
  const { article: a, locale, section } = input
  const path = articleHref(locale, section?.key, a.slug)
  const url = abs(path)
  const cover = rel<Media>(a.cover)
  const images = imageObjects(cover)
  const fallback = images.length ? [] : imageObjects(input.fallbackImage)
  const people = input.authors.filter((x) => !isEditorialAuthor(x))
  const author = input.authors.length
    ? input.authors.map((x) => (isEditorialAuthor(x) ? ref(ORG_ID) : { '@type': 'Person', '@id': authorId(x), name: x.name, url: abs(href(locale, 'authors', x.slug)) }))
    : [ref(ORG_ID)]
  // Sahifadagi ko‘rinadigan sana (byline <time>) publishedAt’dan; JSON-LD u bilan bir xil bo‘lishi kerak.
  const published = isoDate(a.publishedAt || a.firstPublishedAt)
  const modified = isoDate(a.contentUpdatedAt) || published
  const description = a.seoDescription || a.lead || undefined
  const gated = !!(a.isPremium && input.premiumSelector)

  const article: Node = {
    '@type': articleType(a.format),
    '@id': `${url}#article`,
    headline: a.title ?? '',
    ...(description ? { description } : {}),
    inLanguage: locale,
    url,
    mainEntityOfPage: url,
    ...(images.length || fallback.length ? { image: images.length ? images : fallback } : {}),
    ...(published ? { datePublished: published } : {}),
    ...(modified ? { dateModified: modified } : {}),
    author,
    publisher: ref(ORG_ID),
    isPartOf: ref(WEBSITE_ID),
    ...(section?.name ? { articleSection: section.name } : {}),
    ...(gated
      ? { isAccessibleForFree: false, hasPart: { '@type': 'WebPageElement', isAccessibleForFree: false, cssSelector: input.premiumSelector } }
      : {}),
  }

  const crumbs: Crumb[] = [{ name: input.homeName, path: href(locale) }]
  if (section) crumbs.push({ name: section.name, path: href(locale, section.key) })

  const founder = input.founder && !isEditorialAuthor(input.founder) ? input.founder : null
  const persons = people.filter((p) => !founder || authorId(p) !== authorId(founder)).map((p) => personNode(p, locale))
  return graph(article, breadcrumbNode(url, crumbs), ...identityNodes({ settings: input.settings, founder, locale }), ...persons)
}

// ——— Bilimlar bazasi: tashkilot entity’si (PLAN.md 12.3 PR 9) ———

/** Tashkilotning barqaror @id’si (tilga bog‘liq emas). */
export const entityOrgId = (slug: string) => `${ENTITY_ORIGIN}/#organization-${slug}`

/** Tashkilot turi → schema.org turi. */
export function entitySchemaType(type: Organization['type'] | null | undefined): string {
  switch (type) {
    case 'bank':
      return 'BankOrCreditUnion'
    case 'regulator':
    case 'government':
      return 'GovernmentOrganization'
    case 'fintech':
    case 'payments':
      return 'FinancialService'
    default:
      return 'Organization'
  }
}

/**
 * Tashkilot entity tuguni: faqat CMSdagi tasdiqlangan / public qiymatlar (bo‘sh maydon — xususiyat yo‘q).
 * legalName, identifikatorlar (taxID, leiCode, SWIFT / MB kodi — PropertyValue), parentOrganization / subOrganization (aloqalardan),
 * sameAs — rasmiy sayt. Egalik sxemaga chiqarilmaydi (schema.org’da mos xususiyat yo‘q).
 */
export function entityOrganizationNode(o: Organization): Node {
  const aliases = uniq([o.brandName, ...(o.aliases ?? []).map((x) => x.value)]).filter((v) => v !== o.name && v !== o.slug)
  const ids = o.identifiers ?? {}
  const identifier = [
    ids.swift ? { '@type': 'PropertyValue', propertyID: 'SWIFT', value: ids.swift } : null,
    ids.cbuCode ? { '@type': 'PropertyValue', propertyID: 'CBU', value: ids.cbuCode } : null,
  ].filter(Boolean)
  const related = (kind: string) =>
    uniq((o.relationships ?? []).filter((r) => r.type === kind).map((r) => rel<Organization>(r.target)?.slug)).map((slug) => ref(entityOrgId(slug)))
  const parents = related('parent')
  const subs = related('subsidiary')
  return {
    '@type': entitySchemaType(o.type),
    '@id': entityOrgId(o.slug),
    name: o.name,
    ...(o.legalName ? { legalName: o.legalName } : {}),
    ...(o.description ? { description: o.description } : {}),
    ...(aliases.length ? { alternateName: aliases } : {}),
    ...(o.website ? { url: o.website, sameAs: [o.website] } : {}),
    ...(ids.inn ? { taxID: ids.inn } : {}),
    ...(ids.lei ? { leiCode: ids.lei } : {}),
    ...(identifier.length ? { identifier } : {}),
    ...(o.country ? { address: { '@type': 'PostalAddress', addressCountry: o.country } } : {}),
    ...(parents.length ? { parentOrganization: parents.length === 1 ? parents[0] : parents } : {}),
    ...(subs.length ? { subOrganization: subs } : {}),
  }
}

// ——— Moliyaviy mahsulot (PLAN.md 12.3 PR 9) ———

/** Tashkilotning barqaror @id’si (organization.tsx dagi orgJsonLdId bilan bir xil format). */
export const organizationEntityId = (slug: string) => `${ENTITY_ORIGIN}/#organization-${slug}`
export const productEntityId = (slug: string) => `${ENTITY_ORIGIN}/#product-${slug}`

/** Mahsulot turi → schema.org turi. */
export function productSchemaType(productType: string | null | undefined): 'BankAccount' | 'LoanOrCredit' | 'FinancialProduct' {
  if (productType === 'deposit' || productType === 'account') return 'BankAccount'
  if (productType === 'loan' || productType === 'mortgage' || productType === 'bnpl') return 'LoanOrCredit'
  return 'FinancialProduct'
}

export type ProductTermLd = { label: string; value: number | null; unit?: string | null; currency?: string | null; effectiveFrom?: string | null; effectiveTo?: string | null }

export type ProductJsonLdInput = {
  locale: Locale
  path: string
  slug: string
  name: string
  description?: string | null
  productType?: string | null
  category?: string | null
  officialUrl?: string | null
  currency?: string[] | null
  provider: { slug: string; name: string; type?: string | null; website?: string | null }
  /** Faqat joriy shartlar. Raqamli qiymati bo‘lmaganlari offers’ga kirmaydi (soxta qiymat yo‘q). */
  terms: ProductTermLd[]
  crumbs: Crumb[]
}

/**
 * Mahsulot sahifasi: ItemPage + BreadcrumbList + FinancialProduct/BankAccount/LoanOrCredit (+ havola qilingan tashkilot).
 * offers: faqat raqamli qiymati kiritilgan joriy shartlar (UnitPriceSpecification, amal qilish sanalari bilan).
 */
export function productGraph(input: ProductJsonLdInput): Graph {
  const url = abs(input.path)
  const id = productEntityId(input.slug)
  const providerId = organizationEntityId(input.provider.slug)
  const specs = input.terms
    .filter((t) => typeof t.value === 'number' && Number.isFinite(t.value))
    .map((t) => ({
      '@type': 'UnitPriceSpecification',
      name: t.label,
      price: t.value,
      ...(t.currency ? { priceCurrency: t.currency } : {}),
      ...(t.unit ? { unitText: t.unit } : {}),
      ...(isoDate(t.effectiveFrom) ? { validFrom: isoDate(t.effectiveFrom) } : {}),
      ...(isoDate(t.effectiveTo) ? { validThrough: isoDate(t.effectiveTo) } : {}),
    }))
  const type = productSchemaType(input.productType)
  const currency = uniq(input.currency ?? [])
  return graph(
    {
      '@type': 'ItemPage',
      '@id': `${url}#webpage`,
      url,
      name: input.name,
      ...(input.description ? { description: input.description } : {}),
      inLanguage: input.locale,
      isPartOf: ref(WEBSITE_ID),
      about: ref(id),
      breadcrumb: ref(`${url}#breadcrumb`),
    },
    breadcrumbNode(url, input.crumbs),
    {
      '@type': type,
      '@id': id,
      name: input.name,
      url,
      ...(input.description ? { description: input.description } : {}),
      ...(input.category ? { category: input.category } : {}),
      ...(input.officialUrl ? { sameAs: [input.officialUrl] } : {}),
      ...(type === 'LoanOrCredit' && currency.length === 1 ? { currency: currency[0] } : {}),
      provider: ref(providerId),
      ...(specs.length ? { offers: { '@type': 'Offer', url, offeredBy: ref(providerId), priceSpecification: specs } } : {}),
    },
    {
      '@type': input.provider.type === 'bank' ? 'BankOrCreditUnion' : input.provider.type === 'regulator' ? 'GovernmentOrganization' : 'Organization',
      '@id': providerId,
      name: input.provider.name,
      ...(input.provider.website ? { url: input.provider.website } : {}),
    },
  )
}

// ——— hreflang ———

/**
 * hreflang xaritasi. `live` berilsa (maqolalar) faqat shu tillar; x-default → uz faqat uz mavjud bo‘lsa.
 * `live` berilmasa (umumiy sahifalar) uch til + x-default → uz.
 */
export function hreflangs(pathFor: (l: Locale) => string | null | undefined, live?: readonly Locale[] | null): Record<string, string> {
  const all: Locale[] = ['uz', 'ru', 'en']
  const langs = live ? all.filter((l) => live.includes(l)) : all
  const out: Record<string, string> = {}
  for (const l of langs) {
    const p = pathFor(l)
    if (p) out[l] = p
  }
  if (out.uz) out['x-default'] = out.uz
  return out
}

// ——— Hujjatlar va regulyatsiya ———


export type RegulationJsonLdInput = {
  locale: Locale
  path: string
  title: string
  docType?: string | null
  status?: string | null
  officialId?: string | null
  adoptedAt?: string | null
  publishedAt?: string | null
  effectiveAt?: string | null
  expiresAt?: string | null
  originalUrl?: string | null
  summary?: string | null
  issuer?: { slug: string; name: string; path: string } | null
  affected?: { slug: string; name: string }[]
  /** O‘zgartirgan / o‘zgartirilgan hujjatlar sahifalari. */
  amends?: string[]
  amendedBy?: string[]
  crumbs: Crumb[]
  dateModified?: string | null
  now?: Date
}

const day10 = (v: string | null | undefined) => {
  const iso = isoDate(v)
  return iso ? iso.slice(0, 10) : undefined
}

/**
 * Hujjat sahifasi: huquqiy hujjat (qonun, farmon, qaror, nizom, yo‘riqnoma) → Legislation
 * (legislationIdentifier, legislationDate, legislationLegalForce holatdan, legislationPassedBy → chiqargan tashkilot @id, url → rasmiy matn);
 * hisobot → Report; qolganlari → DigitalDocument. + WebPage + BreadcrumbList.
 */
export function regulationGraph(input: RegulationJsonLdInput): Graph {
  const url = abs(input.path)
  const id = `${url}#document`
  const legal = isLegalAct(input.docType)
  const force = legal ? legalForceOf(input, input.now) : undefined
  const issuerRef = input.issuer ? ref(organizationEntityId(input.issuer.slug)) : null
  const common: Node = {
    '@id': id,
    name: input.title,
    inLanguage: input.locale,
    mainEntityOfPage: url,
    ...(input.summary ? { abstract: input.summary } : {}),
    ...(input.originalUrl ? { url: input.originalUrl } : { url }),
    ...(input.affected?.length ? { about: input.affected.map((o) => ref(organizationEntityId(o.slug))) } : {}),
  }
  const doc: Node = legal
    ? {
        '@type': 'Legislation',
        ...common,
        ...(input.officialId ? { legislationIdentifier: input.officialId } : {}),
        ...(day10(input.adoptedAt) ? { legislationDate: day10(input.adoptedAt) } : {}),
        ...(day10(input.publishedAt) ? { datePublished: day10(input.publishedAt) } : {}),
        ...(day10(input.effectiveAt) ? { legislationDateOfApplicability: day10(input.effectiveAt) } : {}),
        ...(day10(input.expiresAt) ? { expires: day10(input.expiresAt) } : {}),
        ...(force ? { legislationLegalForce: `https://schema.org/${force}` } : {}),
        ...(issuerRef ? { legislationPassedBy: issuerRef } : {}),
        ...(input.docType ? { legislationType: docTypeLabels[input.docType as keyof typeof docTypeLabels]?.en } : {}),
        ...(input.amends?.length ? { legislationChanges: input.amends.map((p) => ref(`${abs(p)}#document`)) } : {}),
      }
    : {
        '@type': input.docType === 'report' ? 'Report' : 'DigitalDocument',
        ...common,
        ...(day10(input.publishedAt || input.adoptedAt) ? { datePublished: day10(input.publishedAt || input.adoptedAt) } : {}),
        ...(day10(input.expiresAt) ? { expires: day10(input.expiresAt) } : {}),
        ...(issuerRef ? { publisher: issuerRef, author: issuerRef } : {}),
        ...(input.officialId ? { identifier: input.officialId } : {}),
      }
  const orgNodes: Node[] = [input.issuer, ...(input.affected ?? [])]
    .filter((o): o is { slug: string; name: string; path?: string } => !!o)
    .filter((o, i, list) => list.findIndex((x) => x.slug === o.slug) === i)
    .map((o) => ({ '@type': 'Organization', '@id': organizationEntityId(o.slug), name: o.name }))
  return graph(
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: input.title,
      inLanguage: input.locale,
      isPartOf: ref(WEBSITE_ID),
      breadcrumb: ref(`${url}#breadcrumb`),
      mainEntity: ref(id),
      ...(isoDate(input.dateModified) ? { dateModified: isoDate(input.dateModified) } : {}),
    },
    doc,
    breadcrumbNode(url, input.crumbs),
    ...orgNodes,
  )
}

// ——— Axborot sahifalari va lug‘at (phase 9) ———

/** Tahririy siyosat, Tuzatishlar, Aloqa: WebPage (yoki ContactPage) + BreadcrumbList + tashkilot. */
export function infoPageGraph(input: {
  locale: Locale
  path: string
  type?: 'WebPage' | 'ContactPage'
  name: string
  description?: string | null
  homeName: string
  settings?: Partial<SiteSetting> | null
  founder?: Author | null
}): Graph {
  const url = abs(input.path)
  const founder = input.founder && !isEditorialAuthor(input.founder) ? input.founder : null
  return graph(
    {
      '@type': input.type ?? 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: input.name,
      ...(input.description ? { description: input.description } : {}),
      inLanguage: input.locale,
      isPartOf: ref(WEBSITE_ID),
      about: ref(ORG_ID),
      publisher: ref(ORG_ID),
      breadcrumb: ref(`${url}#breadcrumb`),
    },
    breadcrumbNode(url, [
      { name: input.homeName, path: href(input.locale) },
      { name: input.name, path: input.path },
    ]),
    organizationNode({ settings: input.settings, founder, locale: input.locale }),
  )
}

/** Lug‘at to‘plami: barcha tillarda bitta entity (sahifa URL’i alohida). */
export const GLOSSARY_SET_ID = `${ENTITY_ORIGIN}/#glossary`
/** Atama entity ID: barqaror ASCII kalit (asosiy tildagi slug), muhitdan mustaqil. */
export const glossaryTermId = (key: string) => `${ENTITY_ORIGIN}/#term-${key}`

export type GlossaryTermLd = { key: string; name: string; description?: string | null; path: string; aliases?: string[] }

function definedTermNode(t: GlossaryTermLd, locale: Locale): Node {
  return {
    '@type': 'DefinedTerm',
    '@id': glossaryTermId(t.key),
    name: t.name,
    ...(t.description ? { description: t.description } : {}),
    ...(t.aliases?.length ? { alternateName: t.aliases } : {}),
    url: abs(t.path),
    inLanguage: locale,
    inDefinedTermSet: ref(GLOSSARY_SET_ID),
  }
}

/** Lug‘at indeksi: CollectionPage + DefinedTermSet (hasDefinedTerm). */
export function glossaryIndexGraph(input: { locale: Locale; path: string; name: string; description?: string; homeName: string; terms: GlossaryTermLd[] }): Graph {
  const set: Node = {
    '@type': 'DefinedTermSet',
    '@id': GLOSSARY_SET_ID,
    name: input.name,
    url: abs(input.path),
    inLanguage: input.locale,
    publisher: ref(ORG_ID),
    ...(input.terms.length ? { hasDefinedTerm: input.terms.map((t) => ref(glossaryTermId(t.key))) } : {}),
  }
  return collectionGraph({
    locale: input.locale,
    path: input.path,
    name: input.name,
    description: input.description,
    about: GLOSSARY_SET_ID,
    crumbs: [
      { name: input.homeName, path: href(input.locale) },
      { name: input.name, path: input.path },
    ],
    items: input.terms.map((t) => ({ url: t.path, name: t.name })),
    extra: [set, ...input.terms.map((t) => definedTermNode(t, input.locale))],
  })
}

/** Atama sahifasi: WebPage (mainEntity → DefinedTerm) + DefinedTermSet + BreadcrumbList. */
export function glossaryTermGraph(input: { locale: Locale; term: GlossaryTermLd; setName: string; setPath: string; homeName: string; dateModified?: string | null }): Graph {
  const url = abs(input.term.path)
  const modified = isoDate(input.dateModified)
  return graph(
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: input.term.name,
      ...(input.term.description ? { description: input.term.description } : {}),
      inLanguage: input.locale,
      isPartOf: ref(WEBSITE_ID),
      mainEntity: ref(glossaryTermId(input.term.key)),
      breadcrumb: ref(`${url}#breadcrumb`),
      ...(modified ? { dateModified: modified } : {}),
    },
    definedTermNode(input.term, input.locale),
    { '@type': 'DefinedTermSet', '@id': GLOSSARY_SET_ID, name: input.setName, url: abs(input.setPath), inLanguage: input.locale, publisher: ref(ORG_ID) },
    breadcrumbNode(url, [
      { name: input.homeName, path: href(input.locale) },
      { name: input.setName, path: input.setPath },
      { name: input.term.name, path: input.term.path },
    ]),
  )
}
