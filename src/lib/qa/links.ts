import { isLocale, locales, type Locale } from '../i18n'
import { digestKindForSegment, keyForSegment, sectionKeyForSegment } from '../routes'
import { articleRef, liveLocalesOf, loc, relId, sectionKeyOf, str, type ArticleRef, type QaArticle } from './common'

/** 4. Matndagi havolalar: ichki (pulsnotes.uz yoki /{til}/…) — mavjud sahifalarga tekshiriladi; tashqi — faqat ro‘yxat (tarmoq so‘rovi yo‘q). */
export const SITE_HOSTS = ['pulsnotes.uz', 'www.pulsnotes.uz']

export type BodyLink = { url: string; text: string; linkType: string; doc?: { relationTo?: string; id?: number | string } }

type LexNode = { type?: string; text?: string; url?: string; fields?: { url?: string; linkType?: string; doc?: unknown }; children?: LexNode[] }

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Lexical JSON’dagi `link` / `autolink` tugunlari. */
export function extractLinks(body: unknown): BodyLink[] {
  const root = isObj(body) ? (body.root as LexNode | undefined) : undefined
  if (!root) return []
  const out: BodyLink[] = []
  const textOf = (n: LexNode): string => (typeof n.text === 'string' ? n.text : (n.children ?? []).map(textOf).join(''))
  const walk = (n: LexNode) => {
    if (n.type === 'link' || n.type === 'autolink') {
      const linkType = n.fields?.linkType ?? 'custom'
      const url = str(n.fields?.url ?? n.url)
      let doc: BodyLink['doc']
      const d = n.fields?.doc
      if (isObj(d)) doc = { relationTo: typeof d.relationTo === 'string' ? d.relationTo : undefined, id: relId(d.value as never) }
      out.push({ url, text: textOf(n).trim(), linkType, ...(doc ? { doc } : {}) })
    }
    n.children?.forEach(walk)
  }
  walk(root)
  return out
}

export type LinkKind = 'internal' | 'external' | 'skip'

/**
 * Havola turi va (ichki bo‘lsa) normallashtirilgan yo‘l: host, query va # olib tashlanadi, oxirida slash.
 * mailto:, tel:, # — tekshirilmaydi.
 */
export function classifyLink(url: string, siteHosts: string[] = SITE_HOSTS): { kind: LinkKind; path?: string; host?: string } {
  const u = url.trim()
  if (!u || u.startsWith('#') || /^(mailto|tel|sms|javascript):/i.test(u)) return { kind: 'skip' }
  let path: string
  if (/^https?:\/\//i.test(u) || u.startsWith('//')) {
    let parsed: URL
    try {
      parsed = new URL(u.startsWith('//') ? `https:${u}` : u)
    } catch {
      return { kind: 'external', host: '' }
    }
    const host = parsed.hostname.toLowerCase()
    if (!siteHosts.includes(host)) return { kind: 'external', host }
    path = parsed.pathname
  } else if (u.startsWith('/')) {
    path = u.split(/[?#]/)[0]
  } else {
    // Nisbiy “maqola/” kabi yo‘llar — ichki deb hisoblanmaydi, lekin tekshirib bo‘lmaydi: tashqi ro‘yxatda ko‘rinadi.
    return { kind: 'external', host: '' }
  }
  try {
    path = decodeURI(path)
  } catch {
    /* noto‘g‘ri kodlangan — o‘zi qoladi */
  }
  if (!path.endsWith('/')) path += '/'
  return { kind: 'internal', path }
}

/** Mavjud public sahifalar indeksi (ichki havolalarni tekshirish uchun). */
export type SiteIndex = {
  /** `${til}|${bo‘lim kaliti}|${slug}` — nashr qilingan va shu tilda live. */
  articles: Set<string>
  articleIds: Set<string>
  /** `${til}|${slug}` */
  topics: Set<string>
  authors: Set<string>
  organizations: Set<string>
  datasets: Set<string>
  redirects: Map<string, string>
}

export function buildSiteIndex(input: {
  articles: QaArticle[]
  sectionKeys?: Map<string, string>
  topics?: { slug?: unknown }[]
  authors?: { slug?: string | null }[]
  organizations?: { slug?: string | null }[]
  datasets?: { slug?: string | null }[]
  redirects?: { from?: string | null; to?: string | null }[]
}): SiteIndex {
  const idx: SiteIndex = { articles: new Set(), articleIds: new Set(), topics: new Set(), authors: new Set(), organizations: new Set(), datasets: new Set(), redirects: new Map() }
  for (const a of input.articles) {
    if (a._status !== 'published') continue
    idx.articleIds.add(String(a.id))
    const key = sectionKeyOf(a, input.sectionKeys)
    for (const l of liveLocalesOf(a)) {
      const slug = str(loc(a.slug, l))
      if (key && slug) idx.articles.add(`${l}|${key}|${slug}`)
    }
  }
  for (const t of input.topics ?? []) for (const l of locales) {
    const s = str(loc(t.slug as never, l))
    if (s) idx.topics.add(`${l}|${s}`)
  }
  for (const a of input.authors ?? []) if (str(a.slug)) idx.authors.add(str(a.slug))
  for (const o of input.organizations ?? []) if (str(o.slug)) idx.organizations.add(str(o.slug))
  for (const d of input.datasets ?? []) if (str(d.slug)) idx.datasets.add(str(d.slug))
  for (const r of input.redirects ?? []) {
    const from = str(r.from)
    if (from && str(r.to)) idx.redirects.set(withSlash(from), str(r.to))
  }
  return idx
}

const withSlash = (p: string) => (p.endsWith('/') ? p : p + '/')

export type Resolution = { ok: boolean; reason?: string }

/** Yo‘lni sayt marshrutlari bo‘yicha tekshiradi (src/lib/routes.ts va [section]/[slug] dispatch’iga mos). Yo‘naltirishlar hisobga olinmaydi. */
export function resolveDirect(path: string, idx: SiteIndex): Resolution {
  const parts = path.split('/').filter(Boolean)
  const [lang, seg, slug, extra] = parts
  if (!lang || !isLocale(lang)) return { ok: false, reason: 'Til bo‘lagi yo‘q (/uz/, /ru/, /en/).' }
  const l = lang as Locale
  if (parts.length === 1) return { ok: true }
  const key = keyForSegment(l, seg)
  if (!key) return { ok: false, reason: `“${seg}” — ${l.toUpperCase()} tilida bunday bo‘lim yo‘q.` }
  if (parts.length === 2) return key === 'topic' || key === 'organization' ? { ok: false, reason: 'Slug yo‘q.' } : { ok: true }
  if (parts.length === 3) {
    const section = sectionKeyForSegment(l, seg)
    if (section) return idx.articles.has(`${l}|${section}|${slug}`) ? { ok: true } : { ok: false, reason: 'Nashr qilingan material topilmadi (yoki shu tilda live emas).' }
    if (key === 'topic') return idx.topics.has(`${l}|${slug}`) ? { ok: true } : { ok: false, reason: 'Mavzu topilmadi.' }
    if (key === 'authors') return idx.authors.has(slug) ? { ok: true } : { ok: false, reason: 'Muallif topilmadi.' }
    if (key === 'organization') return idx.organizations.has(slug) ? { ok: true } : { ok: false, reason: 'Tashkilot topilmadi.' }
    if (key === 'data') return idx.datasets.has(slug) ? { ok: true } : { ok: false, reason: 'Dataset topilmadi.' }
    if (key === 'digest') return digestKindForSegment(l, slug) ? { ok: true } : { ok: false, reason: 'Dayjest turi noto‘g‘ri.' }
    if (key === 'currency') return { ok: true }
    return { ok: false, reason: 'Bu sahifada ichki manzil yo‘q.' }
  }
  if (parts.length === 4 && key === 'digest' && digestKindForSegment(l, slug) && /^\d{4}-\d{2}-\d{2}$/.test(extra)) return { ok: true }
  return { ok: false, reason: 'Manzil sayt marshrutlariga mos emas.' }
}

export type LinkStatus = 'ok' | 'redirect' | 'broken'

/** Yo‘naltirishlarni (ko‘pi bilan 3 qadam) hisobga olib tekshirish. */
export function resolveInternal(path: string, idx: SiteIndex): { status: LinkStatus; reason?: string; target?: string } {
  const direct = resolveDirect(path, idx)
  if (direct.ok) return { status: 'ok' }
  let cur = path
  for (let hop = 0; hop < 3; hop++) {
    const to = idx.redirects.get(withSlash(cur))
    if (!to) break
    const c = classifyLink(to)
    if (c.kind !== 'internal' || !c.path) return { status: 'redirect', target: to }
    if (resolveDirect(c.path, idx).ok) return { status: 'redirect', target: c.path }
    cur = c.path
  }
  return { status: 'broken', reason: direct.reason }
}

export type InternalLinkRow = ArticleRef & { locale: Locale; url: string; text: string; status: Exclude<LinkStatus, 'ok'>; reason?: string; target?: string }
export type ExternalLinkRow = ArticleRef & { locale: Locale; url: string; text: string; host: string }

export function auditLinks(articles: QaArticle[], idx: SiteIndex, sectionKeys?: Map<string, string>, siteHosts: string[] = SITE_HOSTS) {
  const internal: InternalLinkRow[] = []
  const external: ExternalLinkRow[] = []
  let internalTotal = 0
  for (const a of articles) {
    let ref: ArticleRef | undefined
    const getRef = () => (ref ??= articleRef(a, sectionKeys))
    for (const l of locales) {
      for (const link of extractLinks(loc(a.body, l))) {
        if (link.linkType === 'internal' && link.doc) {
          internalTotal++
          const id = link.doc.id != null ? String(link.doc.id) : ''
          if (link.doc.relationTo === 'articles' && !idx.articleIds.has(id)) {
            internal.push({ ...getRef(), locale: l, url: `articles #${id || '?'}`, text: link.text, status: 'broken', reason: 'Bog‘langan material nashr qilinmagan yoki o‘chirilgan.' })
          }
          continue
        }
        const c = classifyLink(link.url, siteHosts)
        if (c.kind === 'skip') continue
        if (c.kind === 'external') {
          external.push({ ...getRef(), locale: l, url: link.url, text: link.text, host: c.host ?? '' })
          continue
        }
        internalTotal++
        const r = resolveInternal(c.path!, idx)
        if (r.status !== 'ok') internal.push({ ...getRef(), locale: l, url: link.url, text: link.text, status: r.status, reason: r.reason, target: r.target })
      }
    }
  }
  return { internal, external, internalTotal }
}
