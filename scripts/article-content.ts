/**
 * Tahririy material fayllari (content/articles/<kalit>/) → import “bundle”i (JSON).
 * Sof modul: Payload’siz, faqat node:fs. Format: content/articles/README.md.
 *
 *   meta.json            — barcha tillar uchun umumiy: bo‘lim, janr, mavzular, mualliflar, manbalar, faktlar, muqova
 *   uz.md, ru.md, en.md  — frontmatter (sarlavha, slug, lead, asosiy fikrlar, SEO, intent) + Markdown matn
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'

export const LOCALES = ['uz', 'ru', 'en'] as const
export type Lang = (typeof LOCALES)[number]
export type L<T = string> = Partial<Record<Lang, T>>

export type VariantFile = {
  title: string
  slug: string
  lead: string
  keyPoints: string[]
  seoTitle?: string
  seoDescription?: string
  ogTitle?: string
  ogDescription?: string
  intent?: string
  correctionNote?: string
  /** Markdown matn (H2/H3, ro‘yxat, havola). H1 ishlatilmaydi. */
  body: string
}

export type ArticleMeta = {
  section: 'banks' | 'fintech' | 'payments' | 'economy' | 'ai'
  format: string
  topics?: string[]
  /** Mualliflar sluglari (authors kolleksiyasi): abdulla-butaev, puls-tahririyati. */
  authors: string[]
  editor?: string
  organizations?: Array<{ slug: string; name?: L; type?: string; website?: string; aliases?: string[] }>
  /** Asosiy entity’lar (organizations sluglari). Bo‘sh bo‘lsa — birinchi tashkilot. */
  targetEntities?: string[]
  geoCoverage?: 'uzbekistan' | 'central-asia' | 'cis' | 'global'
  publishedAt?: string
  dateOnly?: boolean
  isPremium?: boolean
  rubric?: 'raqamda'
  /** Bir xil importdagi boshqa material kalitlari (“O‘qishni davom ettiring”). */
  related?: Array<{ key: string; reason?: L }>
  cover?: { file: string; alt: L; caption?: L; credit?: string; rights?: 'own' | 'licensed' | 'press' | 'cc'; isAIIllustration?: boolean }
  sources: Array<{ name: string; url: string; kind?: 'primary' | 'secondary'; publishedAt?: string; checkedAt?: string }>
  facts?: Array<{
    claim: L
    claimType?: 'fact' | 'calculation' | 'estimate' | 'forecast'
    value?: number
    unit?: string
    currency?: string
    period?: string
    baseline?: string
    sourceUrl?: string
    locator?: string
    eventDate?: string
    announcedAt?: string
    effectiveAt?: string
    checkedAt?: string
    verified?: boolean
  }>
  /** Uch tildan kam nashr qilinsa — muharrir sababi (kamida 10 belgi). */
  publishException?: string
}

export type BundleArticle = {
  key: string
  meta: ArticleMeta
  variants: L<VariantFile>
  cover?: { name: string; mimetype: string; base64: string }
}
export type Bundle = { version: 1; articles: BundleArticle[] }

/* ───────── frontmatter: `kalit: qiymat` va `- band` ro‘yxatlari (YAML’ning kichik qismi) ───────── */

const unquote = (s: string) => {
  const t = s.trim()
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1).replace(/\\"/g, '"')
  return t
}

export function parseMarkdownFile(src: string, file = 'markdown'): VariantFile {
  const text = src.replace(/^﻿/, '').replace(/\r\n/g, '\n')
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text)
  if (!m) throw new Error(`${file}: frontmatter (--- … ---) topilmadi`)
  const fm: Record<string, string | string[]> = {}
  let listKey: string | null = null
  for (const raw of m[1].split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue
    const item = /^\s*-\s+(.*)$/.exec(raw)
    if (item && listKey) {
      ;(fm[listKey] as string[]).push(unquote(item[1]))
      continue
    }
    const kv = /^([A-Za-z][\w]*):\s*(.*)$/.exec(raw)
    if (!kv) throw new Error(`${file}: frontmatter qatori tushunilmadi: ${raw}`)
    if (kv[2].trim() === '') {
      fm[kv[1]] = []
      listKey = kv[1]
    } else {
      fm[kv[1]] = unquote(kv[2])
      listKey = null
    }
  }
  const str = (k: string) => (typeof fm[k] === 'string' ? (fm[k] as string) : undefined)
  const need = (k: string) => {
    const v = str(k)
    if (!v) throw new Error(`${file}: “${k}” bo‘sh`)
    return v
  }
  const keyPoints = Array.isArray(fm.keyPoints) ? fm.keyPoints : []
  if (keyPoints.length < 2) throw new Error(`${file}: kamida 2 ta keyPoints kerak`)
  const body = m[2].trim()
  if (/^#\s/m.test(body)) throw new Error(`${file}: matnda H1 (“# …”) ishlatilmaydi — H2 (“## …”) dan boshlang`)
  return {
    title: need('title'),
    slug: need('slug'),
    lead: need('lead'),
    keyPoints,
    seoTitle: str('seoTitle'),
    seoDescription: str('seoDescription'),
    ogTitle: str('ogTitle'),
    ogDescription: str('ogDescription'),
    intent: str('intent'),
    correctionNote: str('correctionNote'),
    body,
  }
}

const MIME: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }

export function readArticleDir(dir: string, key: string): BundleArticle {
  const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8')) as ArticleMeta
  const variants: L<VariantFile> = {}
  for (const l of LOCALES) {
    const f = join(dir, `${l}.md`)
    if (existsSync(f)) variants[l] = parseMarkdownFile(readFileSync(f, 'utf8'), `${key}/${l}.md`)
  }
  if (!variants.uz) throw new Error(`${key}: uz.md yo‘q`)
  let cover: BundleArticle['cover']
  if (meta.cover?.file) {
    const p = join(dir, meta.cover.file)
    const mimetype = MIME[extname(p).toLowerCase()]
    if (!mimetype) throw new Error(`${key}: muqova formati qo‘llanmaydi (${meta.cover.file})`)
    // Fayl nomida mazmun xeshi: rasm almashtirilsa — yangi media yozuvi (eski rasm kutubxonada qoladi).
    const buf = readFileSync(p)
    const hash = createHash('sha256').update(buf).digest('hex').slice(0, 8)
    cover = { name: `${key}-${hash}${extname(p).toLowerCase()}`, mimetype, base64: buf.toString('base64') }
  }
  return { key, meta, variants, cover }
}

/** Papka: content/articles (ichida <kalit>/ papkalar) yoki bitta material papkasi. Tartib — papka nomi bo‘yicha. */
export function readContentDir(root: string, only?: string[]): Bundle {
  const one = existsSync(join(root, 'meta.json'))
  const keys = one
    ? [root.replace(/\/+$/, '').split('/').pop()!]
    : readdirSync(root)
        .filter((n) => !n.startsWith('.') && !n.startsWith('_') && statSync(join(root, n)).isDirectory() && existsSync(join(root, n, 'meta.json')))
        .sort()
  const articles = keys.filter((k) => !only?.length || only.includes(k)).map((k) => readArticleDir(one ? root : join(root, k), k))
  return { version: 1, articles }
}
