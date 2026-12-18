/**
 * Sahifa metadata’si (PLAN.md 7.1, 7.9 T3): canonical (oxirida slash), hreflang, OpenGraph/Twitter, robots.
 * Har sahifa `pageMetadata()` orqali bir xil qoidalar bilan; title shabloni layout’da: '%s | puls.' (V26 setMeta).
 *
 * buildMetadata() sof funksiya (vitest); pageMetadata() serverda SiteSettings va draft rejimini o‘qiydi.
 */
import type { Metadata } from 'next'
import { cache } from 'react'

import type { Media, SiteSetting } from '@/payload-types'

import { localeMeta, type Locale } from './i18n'
import { FALLBACK_LOGO, fileUrl, hreflangs, isoDate, SITE } from './jsonld'

export { hreflangs }

/** Ochiq sahifalar uchun robots (T3). */
export const PUBLIC_ROBOTS = { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } as const
/** Qidiruv natijalari, saqlanganlar, Mening Puls’im, draft/preview, 404. */
export const NOINDEX_ROBOTS = { index: false, follow: true } as const

/** V26: document.title = (title ? title + ' | ' : '') + 'puls.' */
export const TITLE_TEMPLATE = '%s | puls.'
export const SITE_NAME = 'puls.'
/** Brauzer/qidiruv sarlavhasining eng uzun hajmi (Bing “Title too long”, Google ~60 belgidan keyin qisqartiradi). */
export const TITLE_MAX = 60
const TITLE_SUFFIX = TITLE_TEMPLATE.replace('%s', '')

/** Matnni so‘z chegarasida `max` belgigacha qisqartiradi (oxiriga “…”). */
export function clipTitle(text: string, max = TITLE_MAX): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const room = t.slice(0, max - 1)
  const cut = room.lastIndexOf(' ')
  const head = (cut >= max / 2 ? room.slice(0, cut) : room).replace(/[\s,.;:!?\-–—|·(«“"']+$/u, '')
  return head + '…'
}

/**
 * Yakuniy <title>: “Sarlavha | puls.” 60 belgiga sig‘sa — shablon bilan; sig‘masa “ | puls.” tushiriladi;
 * sarlavhaning o‘zi ham uzun bo‘lsa so‘z chegarasida qisqartiriladi. Qisqa sarlavha avvalgidek satr bo‘lib qoladi
 * (layout shabloni qo‘shadi), aks holda `absolute`.
 */
export function fitTitle(t: PageSeo['title']): PageSeo['title'] {
  if (!t) return t
  if (typeof t === 'string') {
    const name = t.replace(/\s+/g, ' ').trim()
    return name.length + TITLE_SUFFIX.length <= TITLE_MAX ? name : { absolute: clipTitle(name) }
  }
  const full = t.absolute.replace(/\s+/g, ' ').trim()
  if (full.length <= TITLE_MAX) return { absolute: full }
  const bare = full.endsWith(TITLE_SUFFIX) ? full.slice(0, -TITLE_SUFFIX.length) : full
  return { absolute: clipTitle(bare) }
}

export type PageSeo = {
  locale: Locale
  /** Canonical yo‘l: href() natijasi (oxirida slash), kerak bo‘lsa ?page=N bilan. */
  path: string
  /** Sahifa sarlavhasi (layout shabloni qo‘shadi). `absolute` — shablonsiz to‘liq sarlavha (SiteSettings shablonlari). */
  title?: string | { absolute: string } | null
  description?: string | null
  /** hreflangs() natijasi. Berilmasa hreflang chiqmaydi. */
  languages?: Record<string, string>
  /** Ulashish rasmi (muqova). Bo‘lmasa SiteSettings.defaultOgImage, u ham bo‘lmasa logotip. */
  image?: Media | null
  imageAlt?: string | null
  type?: 'website' | 'article' | 'profile'
  article?: { publishedTime?: string | null; modifiedTime?: string | null; section?: string | null; authors?: string[]; tags?: string[] }
  /** OG uchun alohida sarlavha/tavsif (maqola: ogTitle/ogDescription). */
  ogTitle?: string | null
  ogDescription?: string | null
  noindex?: boolean
  /** Maqola: CMSdagi nosnippet. */
  nosnippet?: boolean
}

export type SeoContext = { settings?: Partial<SiteSetting> | null; draft?: boolean }

const rel = <T,>(v: unknown): T | null => (v && typeof v === 'object' ? (v as T) : null)

/** OG rasmi: 16:9 varianti (1600×900), bo‘lmasa asl fayl. */
function ogImageOf(media: Media | null | undefined, alt?: string | null) {
  if (!media) return null
  const v = media.sizes?.ratio16x9
  const url = v?.url || media.url
  if (!url) return null
  const width = v?.url ? v.width : media.width
  const height = v?.url ? v.height : media.height
  return { url: fileUrl(url), ...(width ? { width } : {}), ...(height ? { height } : {}), alt: alt || media.alt || SITE_NAME }
}

/** SiteSettings sarlavha shabloni: '{name} | puls.' → to‘liq sarlavha; shablon yo‘q bo‘lsa oddiy nom (layout shabloni qo‘shiladi). */
export function templateTitle(template: string | null | undefined, name: string): PageSeo['title'] {
  return template && template.includes('{name}') ? { absolute: template.replace('{name}', name) } : name
}

const titleText = (t: PageSeo['title']) => (t ? (typeof t === 'string' ? t : t.absolute) : null)

export function buildMetadata(p: PageSeo, ctx: SeoContext = {}): Metadata {
  const s = ctx.settings ?? null
  const title = fitTitle(p.title) || undefined
  const description = p.description || undefined
  const ogTitle = p.ogTitle || titleText(p.title) || SITE_NAME
  const ogDescription = p.ogDescription || description
  const image = ogImageOf(p.image, p.imageAlt) ?? ogImageOf(rel<Media>(s?.defaultOgImage)) ?? null
  const images = image ? [image] : [{ url: FALLBACK_LOGO.path, width: FALLBACK_LOGO.width, height: FALLBACK_LOGO.height, alt: SITE_NAME }]
  const others = Object.keys(p.languages ?? {}).filter((l): l is Locale => l in localeMeta && l !== p.locale)
  const isArticle = p.type === 'article'

  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    alternates: { canonical: p.path, ...(p.languages && Object.keys(p.languages).length ? { languages: p.languages } : {}) },
    robots: p.noindex || ctx.draft ? { ...NOINDEX_ROBOTS } : p.nosnippet ? { index: true, follow: true, nosnippet: true, 'max-image-preview': 'large' } : { ...PUBLIC_ROBOTS },
    openGraph: {
      type: isArticle ? 'article' : (p.type ?? 'website'),
      url: p.path,
      siteName: s?.siteName || SITE_NAME,
      title: ogTitle,
      ...(ogDescription ? { description: ogDescription } : {}),
      locale: localeMeta[p.locale].ogLocale,
      ...(others.length ? { alternateLocale: others.map((l) => localeMeta[l].ogLocale) } : {}),
      images,
      ...(isArticle && p.article
        ? {
            ...(isoDate(p.article.publishedTime) ? { publishedTime: isoDate(p.article.publishedTime) } : {}),
            ...(isoDate(p.article.modifiedTime) ? { modifiedTime: isoDate(p.article.modifiedTime) } : {}),
            ...(p.article.section ? { section: p.article.section } : {}),
            ...(p.article.authors?.length ? { authors: p.article.authors } : {}),
            ...(p.article.tags?.length ? { tags: p.article.tags } : {}),
          }
        : {}),
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title: ogTitle,
      ...(ogDescription ? { description: ogDescription } : {}),
      images: images.map((i) => i.url),
    },
  }
}

/** Sayt sozlamalari (SEO global) — bir render ichida bir marta. Baza ishlamasa null. */
export const getSiteSettings = cache(async (locale: Locale): Promise<SiteSetting | null> => {
  const { payloadClient } = await import('./articles')
  const payload = await payloadClient()
  return payload.findGlobal({ slug: 'site-settings', locale, depth: 1 }).catch(() => null)
})

/** Server: SiteSettings + draft rejimi bilan to‘liq metadata. */
export async function pageMetadata(p: PageSeo): Promise<Metadata> {
  const { draftMode } = await import('next/headers')
  const [settings, draft] = await Promise.all([getSiteSettings(p.locale), draftMode().then((d) => d.isEnabled).catch(() => false)])
  return buildMetadata(p, { settings, draft })
}

/**
 * Topilmagan sahifa: faqat sarlavha. notFound() (to‘g‘ridan-to‘g‘ri yoki NotFoundPage ichida) javobiga Next o‘zi
 * `<meta name="robots" content="noindex">` qo‘shadi; bu yerda ham bersak ikkinchi robots tegi chiqadi.
 */
export function notFoundMetadata(title: string): Metadata {
  return { title }
}

export { SITE }

/** Asoschi: Sayt sozlamalaridagi “Asoschi”, bo‘lmasa asoschi slugi bo‘yicha (about.tsx bilan bir xil qoida). */
export const getFounder = cache(async (locale: Locale) => {
  const { payloadClient } = await import('./articles')
  const { FOUNDER_SLUG } = await import('./routes')
  const settings = await getSiteSettings(locale)
  const fromSettings = settings?.founder && typeof settings.founder === 'object' ? settings.founder : null
  if (fromSettings) return fromSettings
  const payload = await payloadClient()
  const res = await payload.find({ collection: 'authors', locale, depth: 1, limit: 1, where: { slug: { equals: FOUNDER_SLUG } } }).catch(() => null)
  return res?.docs[0] ?? null
})
