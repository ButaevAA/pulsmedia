/**
 * Uch til tekshiruvi (PLAN.md 12.3 PR 14): hisobot, tarjima vazifasi emas.
 * 1. Lug‘atlar (src/lib/dict-*.ts, src/lib/dictionaries.ts): har kalit uz/ru/en da bor; bo‘sh qator yo‘q;
 *    ru/en qiymatlarida o‘zbekcha matn qolmagan (evristika: o‘/g‘ harflari yoki ko‘p uchraydigan o‘zbekcha so‘zlar).
 * 2. Nashr qilingan hujjatlarda ru/en dagi bo‘sh lokalizatsiyalangan maydonlar (uz to‘ldirilgan, faqat sonlar).
 * Ishga tushirish: pnpm check:i18n (Markdown stdout). Chiqish kodi har doim 0 (hisobot).
 */
import fs from 'node:fs'
import path from 'node:path'

import { getPayload, type Field } from 'payload'
import config from '@payload-config'

const LOCALES = ['uz', 'ru', 'en'] as const
type L = (typeof LOCALES)[number]
const LIB = path.resolve(process.cwd(), 'src/lib')
const files = fs.readdirSync(LIB).filter((f) => /^dict-.*\.ts$/.test(f) || f === 'dictionaries.ts').sort()

/** Ichma-ich obyektni yo‘l → qiymat juftlariga yoyadi (massivlar indeks bilan). Funksiyalar “(fn)”. */
function flatten(v: unknown, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
  if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) flatten(x, prefix ? `${prefix}.${k}` : k, out)
  } else out[prefix] = typeof v === 'function' ? '(fn)' : v
  return out
}

const UZ_LETTERS = /[oOgG][‘ʻ`']/
const UZ_WORDS = /(^|[^\p{L}])(va|bilan|uchun|haqida|bo‘yicha|yo‘q|emas|sahifa|tahririyat|yangiliklar|barchasi|ko‘rish|saqlash|qidiruv|mavzular?|kuzatish|muallif|hujjat|manba|ma’lumot|batafsil|ochish|yopish)(?=$|[^\p{L}])/iu
/** Atoqli otlar va brendlar — o‘zbekcha bo‘lsa ham ru/en da qolishi mumkin. */
const ALLOW = /Puls tahririyati|Tongi Puls|Kechki Puls|Mening Puls|pulsnotes|Puls’im|O‘zbekcha|O'zbekcha|Oʻzbekcha/i

type DictIssue = { file: string; kind: string; key: string; detail: string }
const issues: DictIssue[] = []
const summary: Array<{ file: string; sets: number; keys: number }> = []

for (const file of files) {
  const mod = (await import(path.join(LIB, file))) as Record<string, unknown>
  const sets: Array<{ name: string; byLocale: Record<L, Record<string, unknown>> }> = []
  for (const [name, exp] of Object.entries(mod)) {
    if (typeof exp === 'function' && /^get\w*Dictionary$/.test(name)) {
      sets.push({ name, byLocale: Object.fromEntries(LOCALES.map((l) => [l, flatten((exp as (l: L) => unknown)(l))])) as Record<L, Record<string, unknown>> })
    } else if (exp && typeof exp === 'object' && !Array.isArray(exp)) {
      // Record<kalit, Record<Locale, string>> (masalan formatLabels) yoki Record<Locale, …>.
      const vals = Object.values(exp as Record<string, unknown>)
      const isLocaleMap = (x: unknown) => !!x && typeof x === 'object' && LOCALES.every((l) => l in (x as object))
      if (isLocaleMap(exp)) sets.push({ name, byLocale: Object.fromEntries(LOCALES.map((l) => [l, flatten((exp as Record<L, unknown>)[l])])) as Record<L, Record<string, unknown>> })
      else if (vals.length && vals.every(isLocaleMap))
        sets.push({ name, byLocale: Object.fromEntries(LOCALES.map((l) => [l, Object.fromEntries(Object.entries(exp as Record<string, Record<L, unknown>>).flatMap(([k, x]) => Object.entries(flatten(x[l], k))))])) as Record<L, Record<string, unknown>> })
    }
  }
  let keys = 0
  for (const set of sets) {
    const all = new Set(LOCALES.flatMap((l) => Object.keys(set.byLocale[l])))
    keys += all.size
    for (const key of all) {
      const label = `${set.name}: ${key}`
      for (const l of LOCALES) {
        const v = set.byLocale[l][key]
        if (!(key in set.byLocale[l])) issues.push({ file, kind: `kalit yo‘q (${l})`, key: label, detail: '' })
        else if (typeof v === 'string' && !v.trim()) issues.push({ file, kind: `bo‘sh qator (${l})`, key: label, detail: '' })
        else if ((l === 'ru' || l === 'en') && typeof v === 'string' && !ALLOW.test(v) && (UZ_LETTERS.test(v) || UZ_WORDS.test(v)))
          issues.push({ file, kind: `o‘zbekcha matn? (${l})`, key: label, detail: v.slice(0, 90) })
      }
    }
  }
  summary.push({ file, sets: sets.length, keys })
}

// ── 2. Nashr qilingan hujjatlar: ru/en dagi bo‘sh lokalizatsiyalangan maydonlar ──
const payload = await getPayload({ config })
type Loc = { name: string; type: string }
function localizedFields(fields: Field[], prefix = ''): Loc[] {
  const out: Loc[] = []
  for (const f of fields) {
    const any = f as Field & { name?: string; localized?: boolean; fields?: Field[]; tabs?: Array<{ name?: string; fields: Field[] }> }
    if (any.type === 'tabs') for (const t of any.tabs ?? []) out.push(...localizedFields(t.fields, t.name ? `${prefix}${t.name}.` : prefix))
    else if ((any.type === 'row' || any.type === 'collapsible') && any.fields) out.push(...localizedFields(any.fields, prefix))
    else if (any.name && any.localized && ['text', 'textarea', 'richText', 'array', 'group', 'json', 'select'].includes(any.type)) out.push({ name: prefix + any.name, type: any.type })
    else if (any.type === 'group' && any.name && any.fields) out.push(...localizedFields(any.fields, `${prefix}${any.name}.`))
  }
  return out
}
const empty = (v: unknown): boolean =>
  v === null || v === undefined || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && v.length === 0) ||
  (typeof v === 'object' && v !== null && 'root' in (v as object) && !JSON.stringify(v).includes('"text":"'))
const at = (doc: Record<string, unknown>, p: string) => p.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), doc)

const coll: Array<{ slug: string; docs: number; rows: Array<{ field: string; ru: number; en: number }> }> = []
/** Ichki (tahririy/QA) lokalizatsiyalangan maydonlar — o‘quvchiga ko‘rinmaydi, hisobotga kirmaydi. */
const INTERNAL_FIELDS = new Set(['editorialReview', 'entitySuggestions', 'readiness', 'translationStatus'])
const SKIP = new Set(['seo-geo-audits', 'audit-log', 'benchmark-responses', 'benchmark-runs', 'benchmark-prompts', 'payload-jobs', 'users'])
for (const c of payload.config.collections) {
  if (SKIP.has(c.slug) || c.slug.startsWith('payload-')) continue
  const fields = localizedFields(c.fields).filter((f) => !INTERNAL_FIELDS.has(f.name.split('.')[0]!))
  if (!fields.length) continue
  const where = c.versions && (c.versions as { drafts?: unknown }).drafts ? { _status: { equals: 'published' } } : undefined
  const res = await payload.find({ collection: c.slug as never, locale: 'all' as never, depth: 0, limit: 5000, pagination: false, ...(where ? { where: where as never } : {}) })
  const docs = res.docs as Array<Record<string, unknown>>
  const rows = fields
    .map((f) => {
      const count = (l: L) => docs.filter((d) => {
        const v = at(d, f.name) as Record<string, unknown> | undefined
        return v && typeof v === 'object' && !empty(v.uz) && empty(v[l])
      }).length
      return { field: f.name, ru: count('ru'), en: count('en') }
    })
    .filter((r) => r.ru || r.en)
  coll.push({ slug: c.slug, docs: docs.length, rows })
}
const globalsRows: Array<{ slug: string; field: string; ru: boolean; en: boolean }> = []
for (const g of payload.config.globals) {
  const doc = (await payload.findGlobal({ slug: g.slug as never, locale: 'all' as never, depth: 0 })) as Record<string, unknown>
  for (const f of localizedFields(g.fields).filter((x) => !INTERNAL_FIELDS.has(x.name.split('.')[0]!))) {
    const v = at(doc, f.name) as Record<string, unknown> | undefined
    if (v && typeof v === 'object' && !empty(v.uz) && (empty(v.ru) || empty(v.en))) globalsRows.push({ slug: g.slug, field: f.name, ru: empty(v.ru), en: empty(v.en) })
  }
}

// ── Hisobot ──
const esc = (s: string) => s.replace(/\|/g, '\\|')
console.log(`# Uch til tekshiruvi\n\n${new Date().toISOString()}\n\n## 1. Lug‘atlar\n`)
console.log('| Fayl | To‘plamlar | Kalitlar | Muammolar |\n|---|---|---|---|')
for (const s of summary) console.log(`| ${s.file} | ${s.sets} | ${s.keys} | ${issues.filter((i) => i.file === s.file).length} |`)
const byKind = issues.reduce<Record<string, number>>((a, i) => ((a[i.kind.replace(/ \(.*/, '')] = (a[i.kind.replace(/ \(.*/, '')] ?? 0) + 1), a), {})
console.log(`\nJami: ${Object.entries(byKind).map(([k, n]) => `${k} — ${n}`).join(', ') || 'muammo yo‘q'}.\n`)
if (issues.length) {
  console.log('| Fayl | Tur | Kalit | Qiymat |\n|---|---|---|---|')
  for (const i of issues) console.log(`| ${i.file} | ${i.kind} | ${esc(i.key)} | ${esc(i.detail)} |`)
}
console.log('\n## 2. Nashr qilingan hujjatlar: uz to‘ldirilgan, ru/en bo‘sh (hujjatlar soni)\n')
console.log('| Kolleksiya | Nashr qilingan | Maydon | ru bo‘sh | en bo‘sh |\n|---|---|---|---|---|')
for (const c of coll) {
  if (!c.rows.length) console.log(`| ${c.slug} | ${c.docs} | — | 0 | 0 |`)
  for (const r of c.rows) console.log(`| ${c.slug} | ${c.docs} | ${r.field} | ${r.ru} | ${r.en} |`)
}
if (globalsRows.length) {
  console.log('\n| Global | Maydon | ru bo‘sh | en bo‘sh |\n|---|---|---|---|')
  for (const g of globalsRows) console.log(`| ${g.slug} | ${g.field} | ${g.ru ? 'ha' : '—'} | ${g.en ? 'ha' : '—'} |`)
}
process.exit(0)
