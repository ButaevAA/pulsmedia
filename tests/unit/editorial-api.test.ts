import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { editorialConfig } from '@/lib/editorial-api/config'
import { errorBody, EditorialError } from '@/lib/editorial-api/errors'
import { sniffImage } from '@/lib/editorial-api/image'
import { bearer, generateKey, hashSecret, parseKey, publicKeyId, secretMatches } from '@/lib/editorial-api/keys'
import { markdownIssues } from '@/lib/editorial-api/markdown-safety'
import { parseMediaMeta } from '@/lib/editorial-api/media-meta'
import { hasScope } from '@/lib/editorial-api/scopes'
import { coverProblems, isDate, isSlug, missingTranslationFields, parseArticleInput, publishProblems, type StoredArticle, type StoredCover } from '@/lib/editorial-api/validate'

const tr = (l: string) => ({
  title: `Eskrou ${l} sarlavha`,
  lead: 'Lead matni yetarlicha uzun bo‘lishi kerak, raqam 2026 bilan.',
  key_points: ['Birinchi fikr.', 'Ikkinchi fikr.'],
  body_markdown: '## Kontekst\n\nMatn [manba](https://cbu.uz/uz/x/) bilan.\n\nIkkinchi paragraf.',
  slug: `eskrou-${l}`,
  seo_title: 'SEO title',
  meta_description: 'Meta description matni etarlicha uzun bo‘lsin, ellik belgidan ortiq yozamiz bu yerda.',
  og_title: 'OG title',
  og_description: 'OG description',
  keywords: ['eskrou'],
})

const goodCover: StoredCover = {
  id: 1,
  image_kind: 'event_photo',
  source_url: 'https://example.uz/photo',
  credit: 'Foto: Example',
  alt: { uz: 'a', ru: 'b', en: 'c' },
  caption: { uz: 'a', ru: 'b', en: 'c' },
  is_ai_illustration: false,
  provenance: { checked_by: 'Muharrir', checked_at: '2026-12-17T10:00:00.000Z', usage_basis: 'Kelishuv' },
}

const stored = (over: Partial<StoredArticle> = {}): StoredArticle => ({
  category: 'banks',
  format: 'news',
  author_ids: ['puls-tahririyati'],
  tags: ['banklar'],
  sources: [{ url: 'https://cbu.uz/uz/x/', name: 'Markaziy bank', kind: 'primary', published_at: '2026-12-16' }],
  cover: goodCover,
  translations: { uz: { ...tr('uz'), intent: null }, ru: { ...tr('ru'), intent: null }, en: { ...tr('en'), intent: null } },
  publish_exception: false,
  ...over,
})

describe('editorial API keys', () => {
  it('generates parseable keys and stores only a hash', () => {
    const k = generateKey('test')
    const p = parseKey(k.key)!
    expect(p.env).toBe('test')
    expect(p.keyId).toBe(k.keyId)
    expect(k.secretHash).toBe(hashSecret(p.secret))
    expect(k.secretHash).not.toContain(p.secret)
    expect(secretMatches(p.secret, k.secretHash)).toBe(true)
    expect(secretMatches(p.secret + 'x', k.secretHash)).toBe(false)
    expect(secretMatches(p.secret, null)).toBe(false)
  })
  it('rejects malformed keys and parses bearer header', () => {
    expect(parseKey('puls_prod_abc_def')).toBeNull()
    expect(parseKey('')).toBeNull()
    expect(bearer('Bearer abc')).toBe('abc')
    expect(bearer('Basic abc')).toBeNull()
    const k = generateKey('live')
    expect(publicKeyId(k.key)).toBe(k.keyId)
    expect(publicKeyId('garbage')).toBeNull()
  })
  it('checks scopes exactly', () => {
    expect(hasScope(['articles:draft:write'], 'articles:publish')).toBe(false)
    expect(hasScope(['articles:publish'], 'articles:publish')).toBe(true)
  })
})

describe('editorial API config', () => {
  it('uses safe defaults and env overrides', () => {
    expect(editorialConfig({ NODE_ENV: 'production' }).env).toBe('live')
    expect(editorialConfig({ NODE_ENV: 'production' }).requireHttps).toBe(true)
    expect(editorialConfig({ NODE_ENV: 'production', EDITORIAL_API_ENV: 'test' }).env).toBe('test')
    expect(editorialConfig({}).env).toBe('test')
    expect(editorialConfig({ EDITORIAL_API_MAX_UPLOAD_BYTES: '1000' }).maxUploadBytes).toBe(1000)
    expect(editorialConfig({ EDITORIAL_API_MAX_UPLOAD_BYTES: 'abc' }).maxUploadBytes).toBe(15 * 1024 * 1024)
  })
})

describe('error format', () => {
  it('has code, message, request id and field errors only', () => {
    const b = errorBody(new EditorialError(422, 'validation_failed', 'x', [{ field: 'translations.ru.title', locale: 'ru', code: 'required', message: 'm' }]), 'req_1')
    expect(b).toEqual({ error: { code: 'validation_failed', message: 'x', request_id: 'req_1', errors: [{ field: 'translations.ru.title', locale: 'ru', code: 'required', message: 'm' }] } })
  })
})

describe('markdown safety', () => {
  it('accepts normal markdown', () => {
    expect(markdownIssues('## Sarlavha\n\nMatn [havola](https://cbu.uz/) va [ichki](/uz/banklar/x/).\n\n- band\n- band')).toEqual([])
    expect(markdownIssues('Kod: `<script>` misol')).toEqual([])
    expect(markdownIssues('```\n<div>x</div>\n```')).toEqual([])
    expect(markdownIssues('Avtohavola <https://cbu.uz/> mumkin')).toEqual([])
    expect(markdownIssues('5 < 7 va 8 > 3')).toEqual([])
  })
  it('rejects raw html, unsafe links, images and h1', () => {
    expect(markdownIssues('Salom <script>alert(1)</script>').map((i) => i.code)).toContain('html_not_allowed')
    expect(markdownIssues('<img src=x onerror=alert(1)>').map((i) => i.code)).toContain('html_not_allowed')
    expect(markdownIssues('[x](javascript:alert(1))').map((i) => i.code)).toContain('unsafe_link')
    expect(markdownIssues('[x]( data:text/html,abc)').map((i) => i.code)).toContain('unsafe_link')
    expect(markdownIssues('[x]: javascript:alert(1)').map((i) => i.code)).toContain('unsafe_link')
    expect(markdownIssues('![a](https://x/y.png)').map((i) => i.code)).toContain('html_not_allowed')
    expect(markdownIssues('# H1').map((i) => i.code)).toContain('h1_not_allowed')
    expect(markdownIssues('<!-- izoh -->').map((i) => i.code)).toContain('html_not_allowed')
  })
})

describe('image sniffing', () => {
  it('detects formats from content, not name', async () => {
    const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } }).png().toBuffer()
    const jpg = await sharp(png).jpeg().toBuffer()
    const webp = await sharp(png).webp().toBuffer()
    expect(sniffImage(png)).toBe('png')
    expect(sniffImage(jpg)).toBe('jpeg')
    expect(sniffImage(webp)).toBe('webp')
    expect(sniffImage(Buffer.from('GIF89a......'))).toBeNull()
    expect(sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull()
  })
})

describe('article input validation', () => {
  it('accepts a full three-language draft', () => {
    const r = parseArticleInput({ category: 'banks', format: 'news', author_id: 'puls-tahririyati', tags: ['banklar'], event_date: '2026-12-16', translations: { uz: tr('uz'), ru: tr('ru'), en: tr('en') } }, 'create')
    expect(r.errors).toEqual([])
    expect(r.value.translations?.ru?.slug).toBe('eskrou-ru')
  })
  it('reports field and locale for errors', () => {
    const r = parseArticleInput({ category: 'xx', translations: { ru: { ...tr('ru'), slug: 'Bad Slug', body_markdown: '<b>x</b>' }, de: {} }, extra: 1 }, 'create')
    const f = r.errors.map((e) => `${e.field}|${e.locale ?? ''}|${e.code}`)
    expect(f).toContain('category||invalid_value')
    expect(f).toContain('translations.ru.slug|ru|invalid_slug')
    expect(f).toContain('translations.ru.body_markdown|ru|html_not_allowed')
    expect(f).toContain('translations.de|ru|unknown_locale'.replace('|ru|', '||'))
    expect(f).toContain('extra||unknown_field')
  })
  it('requires a title on create and something on patch', () => {
    expect(parseArticleInput({ category: 'banks' }, 'create').errors[0]?.field).toBe('translations')
    expect(parseArticleInput({}, 'patch').errors[0]?.code).toBe('empty')
    expect(parseArticleInput({ event_date: '2026-02-30' }, 'patch').errors[0]?.code).toBe('invalid_date')
    expect(parseArticleInput({ sources: [{ url: 'ftp://x', name: '' }] }, 'patch').errors.map((e) => e.code)).toEqual(['invalid_url', 'required'])
  })
  it('validates slugs and dates', () => {
    expect(isSlug('eskrou-hisob-raqami')).toBe(true)
    expect(isSlug('Eskrou')).toBe(false)
    expect(isSlug('a--b')).toBe(false)
    expect(isDate('2026-12-17')).toBe(true)
    expect(isDate('2026-13-01')).toBe(false)
  })
})

describe('publish completeness', () => {
  it('passes a complete article', () => {
    expect(publishProblems(stored())).toEqual([])
  })
  it('blocks a missing translation with field and locale', () => {
    const s = stored()
    s.translations.ru = { ...s.translations.ru, title: '', body_markdown: '' }
    const p = publishProblems(s)
    expect(p).toContainEqual(expect.objectContaining({ field: 'translations.ru.title', locale: 'ru' }))
    expect(p).toContainEqual(expect.objectContaining({ field: 'translations.ru.body_markdown', locale: 'ru' }))
  })
  it('requires a primary source', () => {
    const p = publishProblems(stored({ sources: [{ url: 'https://x.uz/', name: 'X', kind: 'secondary' }] }))
    expect(p.map((x) => x.code)).toContain('primary_source_required')
  })
  it('blocks missing photo credit, AI images and missing provenance', () => {
    expect(coverProblems({ ...goodCover, credit: '' }).map((x) => x.field)).toContain('cover.credit')
    expect(coverProblems({ ...goodCover, is_ai_illustration: true }).map((x) => x.code)).toContain('ai_image_not_allowed')
    expect(coverProblems({ ...goodCover, image_kind: null }).map((x) => x.field)).toContain('cover.image_kind')
    expect(coverProblems({ ...goodCover, provenance: { checked_by: null, checked_at: null, usage_basis: null } }).length).toBe(3)
    expect(coverProblems({ ...goodCover, alt: { uz: 'a', ru: '', en: 'c' } })).toContainEqual(expect.objectContaining({ field: 'cover.alt', locale: 'ru' }))
    expect(coverProblems(null)[0]?.field).toBe('cover_media_id')
    expect(publishProblems(stored({ publish_exception: true })).map((x) => x.field)).toContain('publish_exception')
  })
  it('lists missing translation fields', () => {
    expect(missingTranslationFields({ ...tr('uz'), key_points: ['one'] })).toEqual(['key_points'])
    expect(missingTranslationFields(undefined).length).toBe(10)
  })
})

describe('media metadata', () => {
  const meta = { source_url: 'https://example.uz/p', credit: 'Foto: X', image_kind: 'event_photo', alt: { uz: 'a', ru: 'b', en: 'c' } }
  it('accepts required fields and defaults rights', () => {
    const r = parseMediaMeta(meta)
    expect(r.errors).toEqual([])
    expect(r.value?.rights).toBe('licensed')
  })
  it('requires source, credit, kind and three alts; refuses AI', () => {
    const r = parseMediaMeta({ ...meta, source_url: 'x', credit: '', image_kind: 'illustration', alt: { uz: 'a' }, is_ai_generated: true })
    const f = r.errors.map((e) => e.field)
    expect(f).toEqual(expect.arrayContaining(['source_url', 'credit', 'image_kind', 'alt.ru', 'alt.en', 'is_ai_generated']))
  })
})
