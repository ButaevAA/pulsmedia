import type { Article, Author, Media, Section } from '@/payload-types'

import { getArticleDictionary } from './dict-article'
import { publishedStamp } from './format'
import { localeMeta, toIsoWithOffset, type Locale } from './i18n'
import { articleHref } from './routes'

/**
 * Maqola → Markdown (agentlar uchun bir xil URL, PLAN.md 12.3 PR 11; AC-07, AC-13).
 * Sof funksiya: bir xil kirish → bir xil chiqish (vaqt, tasodif, muhitga bog‘liq emas — saytning
 * manzili opts.siteUrl orqali beriladi). Chiqishda HTML yo‘q; matndagi Markdown belgilari ekranlanadi.
 */

type Node = {
  type: string
  tag?: string
  listType?: string
  value?: number
  text?: string
  format?: number | string
  children?: Node[]
  fields?: { url?: string }
  url?: string
  headerState?: number
}

const IS_BOLD = 1
const IS_ITALIC = 2
const IS_STRIKE = 4
const IS_CODE = 16

const labels = {
  uz: {
    sources: 'Manbalar',
    facts: 'Faktlar',
    correction: 'Tuzatish',
    author: 'Muallif',
    published: 'Nashr qilingan',
    modified: 'Yangilangan',
    section: 'Bo‘lim',
    canonical: 'Manzil',
    language: 'Til',
    premium: 'Premium material: to‘liq matn obunachilar uchun.',
  },
  ru: {
    sources: 'Источники',
    facts: 'Факты',
    correction: 'Исправление',
    author: 'Автор',
    published: 'Опубликовано',
    modified: 'Обновлено',
    section: 'Раздел',
    canonical: 'Адрес',
    language: 'Язык',
    premium: 'Премиум-материал: полный текст доступен подписчикам.',
  },
  en: {
    sources: 'Sources',
    facts: 'Facts',
    correction: 'Correction',
    author: 'Author',
    published: 'Published',
    modified: 'Modified',
    section: 'Section',
    canonical: 'URL',
    language: 'Language',
    premium: 'Premium story: the full text is available to subscribers.',
  },
} as const satisfies Record<Locale, Record<string, string>>

export type MarkdownOptions = {
  /** Mutlaq URL’lar uchun sayt manzili (NEXT_PUBLIC_SITE_URL). */
  siteUrl: string
  /**
   * Premium matn anonim o‘quvchidan yopiladimi. ArticleView hozir premium matnni ham to‘liq ko‘rsatadi
   * (PREMIUM_GATED_SELECTOR = null), shuning uchun marshrut false beradi. true bo‘lsa — faqat birinchi
   * paragrafgacha (HTML’dagi kabi), qolgani chiqmaydi.
   */
  gated?: boolean
}

// ---------- Ekranlash ----------

/** Oddiy matndagi Markdown belgilari (inline). */
export function escapeMarkdown(s: string): string {
  return s
    .replace(/[\\`*_[\]<>|~]/g, (c) => '\\' + c)
    .replace(/&(?=#?[a-zA-Z0-9]+;)/g, '\\&')
}

/** Satr boshida blok sintaksisi bo‘lib qoladigan belgilar (#, -, +, 1., ===). */
function escapeLineStart(line: string): string {
  return line
    .replace(/^(\s*)(#{1,6})(?=\s|$)/, (_, sp: string, h: string) => sp + '\\' + h)
    .replace(/^(\s*)([-+])(?=\s|$)/, (_, sp: string, c: string) => sp + '\\' + c)
    .replace(/^(\s*)(\d{1,9})([.)])(?=\s|$)/, (_, sp: string, d: string, p: string) => sp + d + '\\' + p)
    .replace(/^(\s*)(=+|-{2,})\s*$/, (_, sp: string, r: string) => sp + '\\' + r)
}

function escapeBlockText(s: string): string {
  return s.split('\n').map(escapeLineStart).join('\n')
}

/** Havola manzili: bo‘shliq va qavslar kodlanadi; nisbiy yo‘l mutlaqqa aylanadi. */
export function absUrl(url: string, site: string): string {
  const u = url.trim()
  const full = /^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('#') ? u : u.startsWith('/') ? site + u : `${site}/${u}`
  return full.replace(/[\s()<>]/g, (c) => encodeURIComponent(c).replace(/[()]/g, (p) => (p === '(' ? '%28' : '%29')))
}

function link(text: string, url: string, site: string): string {
  return `[${text}](${absUrl(url, site)})`
}

// ---------- Lexical → Markdown ----------

const BLOCK_TYPES = new Set(['paragraph', 'heading', 'list', 'listitem', 'quote', 'horizontalrule', 'table', 'tablerow', 'tablecell'])

function codeSpan(s: string): string {
  const runs = s.match(/`+/g) ?? []
  const fence = '`'.repeat(Math.max(0, ...runs.map((r) => r.length)) + 1)
  const pad = s.startsWith('`') || s.endsWith('`') ? ' ' : ''
  return fence + pad + s + pad + fence
}

/** Belgini matn atrofiga qo‘yadi; chetdagi bo‘shliqlar belgidan tashqarida qoladi (`** x**` buzilmasin). */
function wrap(s: string, mark: string): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!
  if (!m[2]) return s
  return `${m[1]}${mark}${m[2]}${mark}${m[3]}`
}

function textNode(node: Node): string {
  const raw = node.text ?? ''
  const f = typeof node.format === 'number' ? node.format : 0
  let out = f & IS_CODE ? codeSpan(raw) : escapeMarkdown(raw)
  if (f & IS_BOLD) out = wrap(out, '**')
  if (f & IS_ITALIC) out = wrap(out, '*')
  if (f & IS_STRIKE) out = wrap(out, '~~')
  return out
}

function inline(nodes: Node[] | undefined, site: string): string {
  return (nodes ?? [])
    .map((node) => {
      switch (node.type) {
        case 'text':
          return textNode(node)
        case 'linebreak':
          return '\\\n'
        case 'tab':
          return node.text ?? '\t'
        case 'link':
        case 'autolink': {
          const url = node.fields?.url ?? node.url
          const label = inline(node.children, site)
          return url ? link(label || escapeMarkdown(url), url, site) : label
        }
        default:
          // Noma’lum inline tugun: matnini yo‘qotmaymiz.
          return node.children ? inline(node.children, site) : node.text ? escapeMarkdown(node.text) : ''
      }
    })
    .join('')
}

function indent(s: string, prefix: string): string {
  return s
    .split('\n')
    .map((line) => (line ? prefix + line : line))
    .join('\n')
}

function listBlock(node: Node, site: string): string {
  const ordered = node.listType === 'number'
  const items = (node.children ?? []).filter((c) => c.type === 'listitem' || c.children?.length || c.text)
  let n = 0
  return items
    .map((item) => {
      const nestedOnly = item.type === 'listitem' && (item.children ?? []).length > 0 && (item.children ?? []).every((c) => c.type === 'list')
      // Lexical ichma-ich ro‘yxatni alohida (matnsiz) listitem ichida saqlaydi — oldingi bandga qo‘shiladi.
      if (nestedOnly) return { nested: (item.children ?? []).map((c) => listBlock(c, site)).join('\n') }
      n += 1
      const marker = ordered ? `${typeof item.value === 'number' && item.value > 0 ? item.value : n}. ` : '- '
      const kids = item.children ?? []
      const textPart = escapeBlockText(inline(kids.filter((c) => c.type !== 'list'), site))
      const nested = kids.filter((c) => c.type === 'list').map((c) => listBlock(c, site))
      return { marker, textPart, nested: nested.join('\n') }
    })
    .reduce<{ out: string[]; pad: string }>(
      (acc, it) => {
        if ('marker' in it && it.marker) {
          const pad = ' '.repeat(it.marker.length)
          const body = indent(it.textPart, pad).slice(pad.length)
          acc.out.push(it.marker + body)
          acc.pad = pad
        }
        if (it.nested) acc.out.push(indent(it.nested, acc.pad || '  '))
        return acc
      },
      { out: [], pad: '' },
    )
    .out.join('\n')
}

function tableBlock(node: Node, site: string): string {
  const rows = (node.children ?? []).map((row) => (row.children ?? []).map((cell) => cellText(cell, site)))
  if (!rows.length) return ''
  const width = Math.max(...rows.map((r) => r.length))
  const pad = (r: string[]) => [...r, ...Array(width - r.length).fill('')]
  const line = (r: string[]) => `| ${pad(r).join(' | ')} |`
  return [line(rows[0]!), `| ${Array(width).fill('---').join(' | ')} |`, ...rows.slice(1).map(line)].join('\n')
}

function cellText(cell: Node, site: string): string {
  // Katak ichidagi paragraflar bitta satrga.
  const parts = (cell.children ?? []).map((c) => (c.type === 'paragraph' ? inline(c.children, site) : BLOCK_TYPES.has(c.type) ? inline(c.children, site) : inline([c], site)))
  return parts.join(' ').replace(/\\\n/g, ' ').replace(/\n/g, ' ').trim()
}

function block(node: Node, site: string): string {
  switch (node.type) {
    case 'paragraph':
      return escapeBlockText(inline(node.children, site))
    case 'heading': {
      // RichText.tsx: h3/h4 o‘zi, qolganlari h2.
      const level = node.tag === 'h3' ? 3 : node.tag === 'h4' ? 4 : 2
      return `${'#'.repeat(level)} ${inline(node.children, site).replace(/\\\n/g, ' ')}`
    }
    case 'list':
      return listBlock(node, site)
    case 'listitem':
      return listBlock({ type: 'list', children: [node] }, site)
    case 'quote': {
      const kids = node.children ?? []
      const inner = kids.some((c) => BLOCK_TYPES.has(c.type)) ? blocks(kids, site) : escapeBlockText(inline(kids, site))
      return inner
        .split('\n')
        .map((l) => (l ? `> ${l}` : '>'))
        .join('\n')
    }
    case 'horizontalrule':
      return '---'
    case 'table':
      return tableBlock(node, site)
    case 'text':
    case 'link':
    case 'autolink':
    case 'linebreak':
      return escapeBlockText(inline([node], site))
    default: {
      // Noma’lum blok: matni saqlanadi (hech qachon tashlab yuborilmaydi).
      const kids = node.children ?? []
      if (kids.some((c) => BLOCK_TYPES.has(c.type))) return blocks(kids, site)
      return escapeBlockText(kids.length ? inline(kids, site) : escapeMarkdown(node.text ?? ''))
    }
  }
}

function blocks(nodes: Node[], site: string): string {
  return nodes
    .map((n) => block(n, site))
    .filter((s) => s.trim())
    .join('\n\n')
}

/** Lexical JSON → Markdown (maqola tanasi). */
export function lexicalToMarkdown(value: unknown, siteUrl: string): string {
  const root = (value as { root?: { children?: Node[] } } | null)?.root
  return blocks(root?.children ?? [], siteUrl.replace(/\/+$/, ''))
}

// ---------- Maqola ----------

const rel = <T>(v: unknown): T | null => (v && typeof v === 'object' ? (v as T) : null)

function isoDate(value: string | null | undefined): string | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : toIsoWithOffset(d).slice(0, 10)
}

function isoDateTime(value: string | null | undefined): string | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : toIsoWithOffset(d)
}

function mediaUrl(media: Media, site: string): string | null {
  if (media.filename) return absUrl(`${process.env.NEXT_PUBLIC_MEDIA_BASE || '/api/media/file'}/${encodeURIComponent(media.filename)}`, site)
  return media.url ? absUrl(media.url, site) : null
}

function paragraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => escapeBlockText(escapeMarkdown(p.trim())))
    .filter(Boolean)
    .join('\n\n')
}

function cell(s: string): string {
  return s.replace(/\s*\n\s*/g, ' ').trim()
}

// ---------- HTML ↔ Markdown ↔ JSON uchun umumiy tanlov (Public Data API ham shulardan foydalanadi) ----------

type ArticleSource = NonNullable<Article['sources']>[number]
type ArticleFact = NonNullable<Article['facts']>[number]

/** Ochiq manbalar: URL’i borlari, CMS tartibida. */
export const publicSources = (a: Article): ArticleSource[] => (a.sources ?? []).filter((s) => s.url)

/** Ochiq faktlar: faqat tasdiqlangan va matni borlari. */
export const publicFacts = (a: Article): ArticleFact[] => (a.facts ?? []).filter((f) => f.verified && f.claim)

/** Nashr va yangilanish sanalari (Markdown metadata bilan bir xil qiymatlar). */
export function articleDates(a: Article, locale: Locale): { published: string | null; modified: string | null } {
  return { published: publishedStamp(a.publishedAt, locale, !!a.dateOnly)?.dateTime ?? null, modified: isoDateTime(a.contentUpdatedAt) }
}

/** Tuzatish eslatmasi (sana — mazmun yangilangan yoki oxirgi tahrir kuni). */
export function correctionOf(a: Article): { text: string; date: string | null } | null {
  const text = a.correctionNote?.trim()
  return text ? { text, date: isoDate(a.contentUpdatedAt || a.updatedAt) } : null
}

/** Sana (YYYY-MM-DD, Asia/Samarkand) — JSON va Markdown uchun. */
export const isoDay = isoDate
export const isoDateTimeOf = isoDateTime

/** Maqolaning Markdown ko‘rinishi (ochiq HTML sahifa anonim o‘quvchiga ko‘rsatadigan matn). */
export function articleToMarkdown(a: Article, locale: Locale, opts: MarkdownOptions): string {
  const site = opts.siteUrl.replace(/\/+$/, '')
  const t = labels[locale]
  const dict = getArticleDictionary(locale)
  const section = rel<Section>(a.section)
  const author = (a.authors ?? []).map((x) => rel<Author>(x)).filter(Boolean)[0] as Author | undefined
  const canonical = site + articleHref(locale, section?.key, a.slug)
  const out: string[] = []

  out.push(`# ${escapeMarkdown(cell(a.title ?? ''))}`)
  if (a.lead) out.push(paragraphs(a.lead))

  // Metadata: ArticleView byline’i kabi — birinchi muallif yoki tahririyat.
  const { published, modified } = articleDates(a, locale)
  const meta = [
    `- ${t.author}: ${escapeMarkdown(author?.name ?? dict.editorialLabel)}`,
    published ? `- ${t.published}: ${published}` : null,
    modified ? `- ${t.modified}: ${modified}` : null,
    section?.name ? `- ${t.section}: ${escapeMarkdown(section.name)}` : null,
    `- ${t.canonical}: ${canonical}`,
    `- ${t.language}: ${localeMeta[locale].htmlLang}`,
  ].filter(Boolean)
  out.push(meta.join('\n'))

  const points = (a.keyPoints ?? []).map((k) => cell(k.text ?? '')).filter(Boolean)
  if (points.length) out.push(`## ${dict.keyPoints}\n\n${points.map((p) => `- ${escapeLineStart(escapeMarkdown(p))}`).join('\n')}`)

  const cover = rel<Media>(a.cover)
  const coverSrc = cover?.alt?.trim() ? mediaUrl(cover, site) : null
  if (cover && coverSrc) out.push(`![${escapeMarkdown(cell(cover.alt))}](${coverSrc})`)

  const body = (a.body?.root?.children ?? []) as Node[]
  if (opts.gated && a.isPremium) {
    // Yopiq premium: birinchi paragrafgacha (shu jumladan), qolgan matn chiqmaydi.
    const first = body.findIndex((n) => n.type === 'paragraph')
    const visible = first >= 0 ? body.slice(0, first + 1) : []
    const md = blocks(visible, site)
    if (md) out.push(md)
    out.push(`*${escapeMarkdown(t.premium)}*`)
  } else {
    const md = blocks(body, site)
    if (md) out.push(md)
  }

  const sources = publicSources(a)
  if (sources.length) {
    const lines = sources.map((s) => {
      const date = isoDate(s.publishedAt)
      return `- ${link(escapeMarkdown(cell(s.name || s.url)), s.url, site)}${date ? ` (${date})` : ''}`
    })
    out.push(`## ${t.sources}\n\n${lines.join('\n')}`)
  }

  const facts = publicFacts(a)
  if (facts.length) {
    const row = (cells: string[]) => `| ${cells.join(' | ')} |`
    const lines = [
      row(['claim', 'value', 'unit', 'currency', 'period', 'source']),
      row(Array(6).fill('---')),
      ...facts.map((f) =>
        row([
          escapeMarkdown(cell(f.claim ?? '')),
          typeof f.value === 'number' ? String(f.value) : '',
          escapeMarkdown(cell(f.unit ?? '')),
          escapeMarkdown(cell(f.currency ?? '')),
          escapeMarkdown(cell(f.period ?? '')),
          f.sourceUrl ? absUrl(f.sourceUrl, site) : '',
        ]),
      ),
    ]
    out.push(`## ${t.facts}\n\n${lines.join('\n')}`)
  }

  const correction = correctionOf(a)
  if (correction) {
    out.push(`## ${t.correction}\n\n${correction.date ? `${correction.date}: ` : ''}${paragraphs(correction.text)}`)
  }

  return out.join('\n\n') + '\n'
}

// ---------- Accept muzokarasi ----------

/**
 * Accept sarlavhasi text/markdown’ni text/html’dan aniq ustun qo‘yadimi.
 * Markdown faqat aniq `text/markdown` bilan (wildcard hisoblanmaydi); HTML uchun eng aniq mos
 * diapazonning q qiymati olinadi (text/html > text/* > *\/*). Teng bo‘lsa yoki sarlavha yo‘q bo‘lsa — HTML.
 */
export function prefersMarkdown(accept: string | null | undefined): boolean {
  if (!accept) return false
  let md = 0
  let html: { q: number; rank: number } = { q: 0, rank: 0 }
  for (const part of accept.split(',')) {
    const [range, ...params] = part.trim().toLowerCase().split(';')
    const type = range?.trim()
    if (!type) continue
    let q = 1
    for (const p of params) {
      const [k, v] = p.split('=').map((x) => x.trim())
      if (k === 'q') {
        const n = Number(v)
        q = Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0
      }
    }
    if (type === 'text/markdown') md = Math.max(md, q)
    const rank = type === 'text/html' ? 3 : type === 'text/*' ? 2 : type === '*/*' ? 1 : 0
    if (rank && (rank > html.rank || (rank === html.rank && q > html.q))) html = { q, rank }
  }
  return md > 0 && md > html.q
}
