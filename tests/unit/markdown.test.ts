import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'

import { articleToMarkdown, escapeMarkdown, lexicalToMarkdown, prefersMarkdown } from '../../src/lib/markdown'
import { proxy } from '../../src/proxy'
import type { Article } from '../../src/payload-types'

const SITE = 'https://pulsnotes.uz'

const t = (text: string, format = 0) => ({ type: 'text', text, format, version: 1 })
const p = (...children: unknown[]) => ({ type: 'paragraph', children, version: 1 })
const li = (...children: unknown[]) => ({ type: 'listitem', children, version: 1 })

const body = {
  root: {
    type: 'root',
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    version: 1,
    children: [
      p(t('Markaziy bank '), t('yangi talablar', 1), t(' va '), t('loyiha', 2), t(' haqida '), t('code_x', 16), t('.')),
      { type: 'heading', tag: 'h2', children: [t('Nima o‘zgaradi')], version: 1 },
      { type: 'heading', tag: 'h3', children: [t('Muddatlar')], version: 1 },
      { type: 'heading', tag: 'h4', children: [t('Tafsilot')], version: 1 },
      {
        type: 'list',
        listType: 'bullet',
        version: 1,
        children: [li(t('birinchi')), li(t('ikkinchi')), li({ type: 'list', listType: 'bullet', children: [li(t('ichki'))], version: 1 })],
      },
      { type: 'list', listType: 'number', version: 1, children: [li(t('bir')), li(t('ikki'))] },
      { type: 'quote', children: [t('Iqtibos matni')], version: 1 },
      p(t('Manba: '), { type: 'link', fields: { url: 'https://cbu.uz/doc (1)', newTab: true }, children: [t('CBU')], version: 1 }, t(' va '), { type: 'autolink', url: '/uz/banklar/', children: [t('bo‘lim')], version: 1 }),
      p(t('satr bir'), { type: 'linebreak', version: 1 }, t('satr ikki')),
      { type: 'horizontalrule', version: 1 },
      {
        type: 'table',
        version: 1,
        children: [
          { type: 'tablerow', children: [{ type: 'tablecell', children: [p(t('Ko‘rsatkich'))] }, { type: 'tablecell', children: [p(t('Qiymat'))] }] },
          { type: 'tablerow', children: [{ type: 'tablecell', children: [p(t('Stavka'))] }, { type: 'tablecell', children: [p(t('14%'))] }] },
        ],
      },
      { type: 'mystery-block', children: [t('yashirin emas')], version: 1 },
      { type: 'upload', text: 'noma’lum matn', version: 1 },
    ],
  },
}

function article(over: Partial<Article> = {}): Article {
  return {
    id: 7,
    title: 'Banklar kiberxavfsizligi: [loyiha]',
    lead: 'Markaziy bank yangi talablar loyihasini e’lon qildi.',
    keyPoints: [{ text: 'Talablar 2027-yildan' }, { text: '# xavf emas' }],
    body,
    section: { id: 1, key: 'banks', name: 'Banklar' } as Article['section'],
    authors: [{ id: 3, name: 'Ali Valiyev', slug: 'ali' }] as Article['authors'],
    cover: { id: 9, alt: 'Bank binosi', filename: 'bank.jpg' } as Article['cover'],
    slug: 'banklar-kiberxavfsizligi',
    publishedAt: '2026-11-30T04:10:00.000Z',
    contentUpdatedAt: '2026-12-01T06:00:00.000Z',
    sources: [
      { name: 'CBU', url: 'https://cbu.uz/uz/press/1', publishedAt: '2026-11-29T10:00:00.000Z' },
      { name: 'Lex.uz', url: 'https://lex.uz/docs/2' },
    ],
    facts: [
      { claim: 'Stavka', value: 14, unit: '%', currency: null, period: '2026-Q4', sourceUrl: 'https://cbu.uz/rate', verified: true },
      { claim: 'Tekshirilmagan raqam', value: 99, verified: false },
    ],
    correctionNote: 'Sana tuzatildi.',
    isPremium: false,
    liveLocales: ['uz'],
    updatedAt: '2026-12-01T06:00:00.000Z',
    createdAt: '2026-11-30T00:00:00.000Z',
    ...over,
  } as Article
}

describe('lexicalToMarkdown', () => {
  const md = lexicalToMarkdown(body, SITE)

  it('har bir tugun turini chiqaradi', () => {
    expect(md).toContain('Markaziy bank **yangi talablar** va *loyiha* haqida `code_x`.')
    expect(md).toContain('## Nima o‘zgaradi')
    expect(md).toContain('### Muddatlar')
    expect(md).toContain('#### Tafsilot')
    expect(md).toContain('- birinchi\n- ikkinchi\n  - ichki')
    expect(md).toContain('1. bir\n2. ikki')
    expect(md).toContain('> Iqtibos matni')
    expect(md).toContain('[CBU](https://cbu.uz/doc%20%281%29)')
    expect(md).toContain('[bo‘lim](https://pulsnotes.uz/uz/banklar/)')
    expect(md).toContain('satr bir\\\nsatr ikki')
    expect(md).toContain('\n---\n')
    expect(md).toContain('| Ko‘rsatkich | Qiymat |\n| --- | --- |\n| Stavka | 14% |')
  })

  it('noma’lum tugunlar matnini yo‘qotmaydi', () => {
    expect(md).toContain('yashirin emas')
    expect(md).toContain('noma’lum matn')
  })

  it('HTML chiqarmaydi', () => {
    expect(lexicalToMarkdown({ root: { children: [p(t('<script>alert(1)</script>'))] } }, SITE)).toBe('\\<script\\>alert(1)\\</script\\>')
  })
})

describe('escapeMarkdown', () => {
  it('maxsus belgilarni ekranlaydi', () => {
    expect(escapeMarkdown('a*b_c[d]`e|f\\')).toBe('a\\*b\\_c\\[d\\]\\`e\\|f\\\\')
    expect(lexicalToMarkdown({ root: { children: [p(t('# emas')), p(t('- emas')), p(t('1. emas'))] } }, SITE)).toBe('\\# emas\n\n\\- emas\n\n1\\. emas')
  })
})

describe('articleToMarkdown', () => {
  const md = articleToMarkdown(article(), 'uz', { siteUrl: SITE })

  it('sarlavha, lead va metadata bloki', () => {
    expect(md.startsWith('# Banklar kiberxavfsizligi: \\[loyiha\\]\n\nMarkaziy bank yangi talablar loyihasini e’lon qildi.\n\n')).toBe(true)
    expect(md).toContain('- Muallif: Ali Valiyev')
    expect(md).toContain('- Nashr qilingan: 2026-11-30T09:10:00+05:00')
    expect(md).toContain('- Yangilangan: 2026-12-01T11:00:00+05:00')
    expect(md).toContain('- Bo‘lim: Banklar')
    expect(md).toContain('- Manzil: https://pulsnotes.uz/uz/banklar/banklar-kiberxavfsizligi/')
    expect(md).toContain('- Til: uz')
  })

  it('muallif yo‘q bo‘lsa — tahririyat; ru sarlavhalari', () => {
    const ru = articleToMarkdown(article({ authors: [] }), 'ru', { siteUrl: SITE })
    expect(ru).toContain('- Автор: Редакция')
    expect(ru).toContain('## Главное')
    expect(ru).toContain('## Источники')
    expect(ru).toContain('- Адрес: https://pulsnotes.uz/ru/banki/banklar-kiberxavfsizligi/')
  })

  it('asosiy fikrlar, muqova, manbalar, tuzatish', () => {
    expect(md).toContain('## Asosiy fikrlar\n\n- Talablar 2027-yildan\n- \\# xavf emas')
    expect(md).toContain('![Bank binosi](https://pulsnotes.uz/api/media/file/bank.jpg)')
    expect(md).toContain('## Manbalar\n\n- [CBU](https://cbu.uz/uz/press/1) (2026-11-29)\n- [Lex.uz](https://lex.uz/docs/2)')
    expect(md).toContain('## Tuzatish\n\n2026-12-01: Sana tuzatildi.')
  })

  it('alt bo‘lmasa muqova chiqmaydi', () => {
    expect(articleToMarkdown(article({ cover: { id: 9, alt: '', filename: 'x.jpg' } as Article['cover'] }), 'uz', { siteUrl: SITE })).not.toContain('![')
  })

  it('faktlar: faqat tasdiqlanganlari, jadval', () => {
    expect(md).toContain('## Faktlar\n\n| claim | value | unit | currency | period | source |\n| --- | --- | --- | --- | --- | --- |\n| Stavka | 14 | % |  | 2026-Q4 | https://cbu.uz/rate |')
    expect(md).not.toContain('Tekshirilmagan')
  })

  it('premium: HTML sahifa kabi (hozir to‘liq), yopilsa yashirin matn chiqmaydi', () => {
    const open = articleToMarkdown(article({ isPremium: true }), 'uz', { siteUrl: SITE })
    expect(open).toContain('satr ikki')
    const gated = articleToMarkdown(article({ isPremium: true }), 'uz', { siteUrl: SITE, gated: true })
    expect(gated).toContain('Markaziy bank **yangi talablar**')
    expect(gated).not.toContain('Nima o‘zgaradi')
    expect(gated).not.toContain('satr ikki')
    expect(gated).toContain('Premium material')
  })

  it('deterministik', () => {
    expect(articleToMarkdown(article(), 'uz', { siteUrl: SITE })).toBe(md)
    expect(articleToMarkdown(structuredClone(article()), 'uz', { siteUrl: SITE + '/' })).toBe(md)
  })
})

describe('prefersMarkdown (Accept)', () => {
  it.each([
    [null, false],
    ['', false],
    ['*/*', false],
    ['text/html', false],
    ['text/markdown', true],
    ['text/markdown, text/html;q=0.9', true],
    ['text/markdown;q=0.9, text/html;q=1', false],
    ['text/markdown;q=0.9, text/html', false],
    ['text/html, text/markdown', false],
    ['text/markdown, */*;q=0.1', true],
    ['text/markdown;q=0.5, */*', false],
    ['text/markdown;q=0.8, text/*;q=0.5', true],
    ['text/markdown;q=0, text/html;q=0', false],
    ['text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', false],
  ])('%s → %s', (accept, want) => {
    expect(prefersMarkdown(accept)).toBe(want)
  })
})

describe('proxy: maqola muzokarasi', () => {
  const run = (url: string, accept?: string, ua?: string) => {
    const headers: Record<string, string> = {}
    if (accept) headers.accept = accept
    if (ua) headers['user-agent'] = ua
    const res = proxy(new NextRequest(url, { headers }))
    return { rewrite: res.headers.get('x-middleware-rewrite'), vary: res.headers.get('vary') }
  }

  it('Markdown → ichki /_md/ marshruti, HTML → Vary: Accept', () => {
    const md = run('http://localhost:3000/uz/banklar/maqola/', 'text/markdown')
    expect(md.rewrite).toContain('/_md/uz/banklar/maqola/')
    expect(md.vary).toBe('Accept')
    for (const accept of [undefined, '*/*', 'text/html']) {
      const html = run('http://localhost:3000/uz/banklar/maqola/', accept)
      expect(html.rewrite).toBeNull()
      expect(html.vary).toBe('Accept')
    }
  })

  it('User-Agent hisobga olinmaydi; maqola bo‘lmagan manzillarga tegmaydi', () => {
    expect(run('http://localhost:3000/uz/banklar/maqola/', undefined, 'GPTBot/1.0').rewrite).toBeNull()
    expect(run('http://localhost:3000/uz/mavzu/x/', 'text/markdown').rewrite).toBeNull()
    expect(run('http://localhost:3000/uz/banklar/rss.xml', 'text/markdown').rewrite).toBeNull()
  })

  it('/_md/ ga tashqaridan → 404', () => {
    expect(run('http://localhost:3000/_md/uz/banklar/maqola/', 'text/markdown').rewrite).toContain('/uz/_/_/_/')
  })
})
