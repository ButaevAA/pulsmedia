import { describe, expect, it } from 'vitest'

import {
  articleGraph,
  articleType,
  authorId,
  fileUrl,
  FOUNDER_ID,
  homeGraph,
  hreflangs,
  isoDate,
  ORG_ID,
  organizationNode,
  profileGraph,
  serializeJsonLd,
  SITE,
  WEBSITE_ID,
} from '../../src/lib/jsonld'
import { articleHref, href } from '../../src/lib/routes'
import { buildMetadata, clipTitle, fitTitle, templateTitle, TITLE_MAX } from '../../src/lib/seo'
import type { Article, Author, Media, SiteSetting } from '../../src/payload-types'

const founder = {
  id: 1,
  name: 'Abdulla Butaev',
  slug: 'abdulla-butaev',
  kind: 'person',
  isFounder: true,
  jsonLdId: 'https://pulsnotes.uz/#person-abdulla-butaev',
  role: 'Bank va fintex eksperti · puls. asoschisi',
  links: [{ label: 'LinkedIn', url: 'https://uz.linkedin.com/in/abdulla-butaev' }],
  expertise: [{ label: 'banklar' }, { label: 'to‘lovlar' }],
  updatedAt: '2026-12-01T06:00:00.000Z',
  createdAt: '2026-12-01T06:00:00.000Z',
} as Author
const editorial = { id: 2, name: 'Puls tahririyati', slug: 'puls-tahririyati', kind: 'organization', jsonLdId: ORG_ID, updatedAt: '', createdAt: '' } as Author
const guest = { id: 3, name: 'Dilnoza Karimova', slug: 'dilnoza-karimova', kind: 'person', updatedAt: '', createdAt: '' } as Author

const settings: Partial<SiteSetting> = {
  siteName: 'puls.',
  telegramUrl: 'https://t.me/pulsnotes',
  organizationSameAs: [{ url: 'https://t.me/pulsnotes' }, { url: 'https://www.wikidata.org/wiki/Q1' }],
  alternateNames: [{ value: 'Puls' }],
}

const cover = {
  id: 9,
  alt: 'Bank binosi',
  url: '/api/media/file/bank.webp',
  width: 1600,
  height: 1000,
  sizes: {
    ratio16x9: { url: '/api/media/file/bank-1600x900.webp', width: 1600, height: 900 },
    ratio4x3: { url: '/api/media/file/bank-1200x900.webp', width: 1200, height: 900 },
    ratio1x1: { url: '/api/media/file/bank-1200x1200.webp', width: 1200, height: 1200 },
  },
  updatedAt: '',
  createdAt: '',
} as Media

const baseArticle = {
  id: 5,
  title: 'Stavka <o‘zgardi>',
  lead: 'Markaziy bank asosiy stavkani o‘zgartirdi.',
  slug: 'stavka-ozgardi',
  format: 'news',
  cover,
  publishedAt: '2026-11-28T05:00:00.000Z',
  firstPublishedAt: '2026-11-28T04:30:00.000Z',
  contentUpdatedAt: '2026-11-29T10:15:00.000Z',
  liveLocales: ['uz', 'ru'],
  updatedAt: '2026-11-30T00:00:00.000Z',
  createdAt: '2026-11-27T00:00:00.000Z',
} as Article

const nodes = (g: { '@graph': Record<string, unknown>[] }) => g['@graph']
const byType = (g: { '@graph': Record<string, unknown>[] }, t: string) => nodes(g).find((n) => n['@type'] === t)!

describe('JSON-LD: barqaror ID’lar', () => {
  it('tashkilot, sayt va asoschi ID’lari muhitdan mustaqil', () => {
    expect(ORG_ID).toBe('https://pulsnotes.uz/#organization')
    expect(WEBSITE_ID).toBe('https://pulsnotes.uz/#website')
    expect(FOUNDER_ID).toBe('https://pulsnotes.uz/#person-abdulla-butaev')
  })
  it('muallif ID’si: tahririyat → tashkilot, asoschi → #person, boshqalar → o‘z profil URL’i (uch tilda bir xil)', () => {
    expect(authorId(editorial)).toBe(ORG_ID)
    expect(authorId(founder)).toBe(FOUNDER_ID)
    expect(authorId({ ...founder, jsonLdId: null })).toBe(FOUNDER_ID)
    expect(authorId(guest)).toBe('https://pulsnotes.uz/uz/authors/dilnoza-karimova/#person')
  })
  it('tashkilot: sameAs (Telegram + CMS), alternateName faqat CMSdan, asoschi yashirin ma’lumotda yo‘q', () => {
    const org = organizationNode({ settings, founder, locale: 'uz' })
    expect(org['@type']).toBe('NewsMediaOrganization')
    expect(org.sameAs).toEqual(['https://t.me/pulsnotes', 'https://www.wikidata.org/wiki/Q1'])
    expect(org.alternateName).toEqual(['Puls'])
    expect(org.founder).toBeUndefined()
    expect(organizationNode({ settings: { siteName: 'puls.' }, founder, locale: 'uz' }).alternateName).toBeUndefined()
  })
  it('bosh sahifa: WebPage + tashkilot + sayt, asoschi Person yo‘q; entity ID va sahifa URL aralashmaydi', () => {
    const g = homeGraph({ settings, founder, locale: 'ru' })
    const page = byType(g, 'WebPage')
    expect(page['@id']).toBe(`${SITE}/ru/#webpage`)
    expect(page.url).toBe(`${SITE}/ru/`)
    expect(byType(g, 'WebSite')).toMatchObject({ '@id': WEBSITE_ID, publisher: { '@id': ORG_ID } })
    expect(nodes(g).filter((n) => n['@type'] === 'Person')).toHaveLength(0)
    expect(JSON.stringify(g)).not.toContain('abdulla-butaev')
    for (const n of nodes(g)) expect(String(n.url ?? '')).not.toContain('#')
  })
  it('profil: ProfilePage.mainEntity → Person @id, uch tilda bitta ID', () => {
    const ids = (['uz', 'ru', 'en'] as const).map((l) => (byType(profileGraph({ author: founder, locale: l, settings, founder }), 'ProfilePage').mainEntity as { '@id': string })['@id'])
    expect(new Set(ids)).toEqual(new Set([FOUNDER_ID]))
    const g = profileGraph({ author: founder, locale: 'uz', settings, founder })
    expect(nodes(g).filter((n) => n['@id'] === FOUNDER_ID)).toHaveLength(1)
  })
})

describe('JSON-LD: sanalar +05:00 (Asia/Samarkand)', () => {
  it('UTC → +05:00', () => {
    expect(isoDate('2026-11-28T04:30:00.000Z')).toBe('2026-11-28T09:30:00+05:00')
    expect(isoDate('2026-11-30T20:00:00Z')).toBe('2026-12-01T01:00:00+05:00')
    expect(isoDate(null)).toBeUndefined()
    expect(isoDate('noto‘g‘ri')).toBeUndefined()
  })
})

describe('JSON-LD: maqola', () => {
  const section = { key: 'banks' as const, name: 'Banklar' }
  const make = (a: Partial<Article>, authors: Author[], premiumSelector?: string) =>
    articleGraph({ article: { ...baseArticle, ...a } as Article, locale: 'uz', authors, section, settings, founder, homeName: 'Bosh sahifa', premiumSelector })

  it('NewsArticle: sarlavha, til, URL, rasm variantlari, haqiqiy sanalar, publisher, isPartOf', () => {
    const g = make({}, [founder])
    const art = byType(g, 'NewsArticle')
    const url = SITE + articleHref('uz', 'banks', 'stavka-ozgardi')
    expect(art).toMatchObject({
      '@id': `${url}#article`,
      headline: 'Stavka <o‘zgardi>',
      inLanguage: 'uz',
      url,
      mainEntityOfPage: url,
      datePublished: '2026-11-28T10:00:00+05:00',
      dateModified: '2026-11-29T15:15:00+05:00',
      publisher: { '@id': ORG_ID },
      isPartOf: { '@id': WEBSITE_ID },
    })
    expect((art.image as { url: string }[]).map((i) => i.url)).toEqual([
      `${SITE}/api/media/file/bank-1600x900.webp`,
      `${SITE}/api/media/file/bank-1200x900.webp`,
      `${SITE}/api/media/file/bank-1200x1200.webp`,
      `${SITE}/api/media/file/bank.webp`,
    ])
    expect(art.author).toEqual([{ '@type': 'Person', '@id': FOUNDER_ID, name: 'Abdulla Butaev', url: `${SITE}/uz/authors/abdulla-butaev/` }])
    expect(art.isAccessibleForFree).toBeUndefined()
  })

  it('sana: ko‘rinadigan publishedAt, bo‘lmasa firstPublishedAt; contentUpdatedAt bo‘lmasa nashr sanasi', () => {
    expect(byType(make({ publishedAt: null }, [founder]), 'NewsArticle').datePublished).toBe('2026-11-28T09:30:00+05:00')
    const art = byType(make({ firstPublishedAt: null, contentUpdatedAt: null }, [founder]), 'NewsArticle')
    expect(art.datePublished).toBe('2026-11-28T10:00:00+05:00')
    expect(art.dateModified).toBe('2026-11-28T10:00:00+05:00')
  })

  it('janr bo‘yicha tur', () => {
    expect(articleType('news')).toBe('NewsArticle')
    expect(articleType('digest')).toBe('NewsArticle')
    expect(articleType('update')).toBe('NewsArticle')
    expect(articleType('analysis')).toBe('Article')
    expect(articleType('opinion')).toBe('Article')
    expect(articleType('interview')).toBe('Article')
    expect(articleType('review')).toBe('Article')
    expect(articleType(null)).toBe('Article')
  })

  it('muallif: tahririyat → tashkilot; boshqa muallif hech qachon asoschiga yozilmaydi', () => {
    expect(byType(make({}, [editorial]), 'NewsArticle').author).toEqual([{ '@id': ORG_ID }])
    expect(byType(make({}, []), 'NewsArticle').author).toEqual([{ '@id': ORG_ID }])
    const g = make({}, [guest])
    const author = byType(g, 'NewsArticle').author as { '@id': string }[]
    expect(author.map((a) => a['@id'])).toEqual(['https://pulsnotes.uz/uz/authors/dilnoza-karimova/#person'])
    // Asoschi yashirin ma'lumotga qo'shilmaydi: na founder, na Person tugun.
    expect(byType(g, 'NewsMediaOrganization').founder).toBeUndefined()
    expect(nodes(g).filter((n) => n['@type'] === 'Person').map((n) => n['@id'])).toEqual(['https://pulsnotes.uz/uz/authors/dilnoza-karimova/#person'])
    expect(JSON.stringify(g)).not.toContain('abdulla-butaev')
  })

  it('BreadcrumbList ko‘rinadigan breadcrumb bilan bir xil: Bosh sahifa / Bo‘lim', () => {
    const crumbs = byType(make({}, [founder]), 'BreadcrumbList').itemListElement as { name: string; item: string }[]
    expect(crumbs.map((c) => [c.name, c.item])).toEqual([
      ['Bosh sahifa', `${SITE}/uz/`],
      ['Banklar', `${SITE}/uz/banklar/`],
    ])
  })

  it('premium: yopilgan qism bo‘lsa isAccessibleForFree=false + hasPart.cssSelector', () => {
    const art = byType(make({ isPremium: true, format: 'analysis' }, [founder], '.v5-premium-body'), 'Article')
    expect(art.isAccessibleForFree).toBe(false)
    expect(art.hasPart).toEqual({ '@type': 'WebPageElement', isAccessibleForFree: false, cssSelector: '.v5-premium-body' })
  })

  it('premium, lekin matn ochiq ko‘rsatilsa — paywall markup yo‘q (yolg‘on da’vo emas)', () => {
    const art = byType(make({ isPremium: true }, [founder]), 'NewsArticle')
    expect(art.isAccessibleForFree).toBeUndefined()
    expect(art.hasPart).toBeUndefined()
  })

  it('serializatsiya: < belgisi \\u003c ga', () => {
    const out = serializeJsonLd(make({}, [founder]))
    expect(out).not.toContain('<')
    expect(out).toContain('Stavka \\u003co‘zgardi>')
    expect(JSON.parse(out)['@graph'][0].headline).toBe('Stavka <o‘zgardi>')
  })
})

describe('fayl URL’lari', () => {
  it('Payload trailing slash’i fayl manzilidan olib tashlanadi (308 bo‘lmasin)', () => {
    expect(fileUrl('/api/media/file/a.webp/')).toBe('/api/media/file/a.webp')
    expect(fileUrl('/api/media/file/a-1200x900.webp')).toBe('/api/media/file/a-1200x900.webp')
    expect(fileUrl('/uz/banklar/')).toBe('/uz/banklar/')
  })
})

describe('hreflang', () => {
  const path = (l: 'uz' | 'ru' | 'en') => href(l, 'banks', `slug-${l}`)
  it('maqola: faqat liveLocales dagi tillar; x-default → uz', () => {
    expect(hreflangs(path, ['uz', 'ru'])).toEqual({ uz: '/uz/banklar/slug-uz/', ru: '/ru/banki/slug-ru/', 'x-default': '/uz/banklar/slug-uz/' })
  })
  it('maqola: uz nashr qilinmagan bo‘lsa x-default yo‘q', () => {
    expect(hreflangs(path, ['ru', 'en'])).toEqual({ ru: '/ru/banki/slug-ru/', en: '/en/banks/slug-en/' })
  })
  it('slug yo‘q tilga hreflang chiqmaydi', () => {
    expect(hreflangs((l) => (l === 'en' ? null : path(l)), ['uz', 'ru', 'en'])).not.toHaveProperty('en')
  })
  it('umumiy sahifalar: uch til + x-default', () => {
    expect(hreflangs((l) => href(l, 'about'))).toEqual({ uz: '/uz/haqida/', ru: '/ru/o-proekte/', en: '/en/about/', 'x-default': '/uz/haqida/' })
  })
})

describe('metadata', () => {
  it('ochiq sahifa: canonical, hreflang, robots, OG/Twitter', () => {
    const m = buildMetadata(
      { locale: 'ru', path: '/ru/banki/x/', title: 'Заголовок', description: 'Лид', languages: { uz: '/uz/banklar/x/', ru: '/ru/banki/x/', 'x-default': '/uz/banklar/x/' }, image: cover, type: 'article', article: { publishedTime: '2026-11-28T04:30:00.000Z', modifiedTime: '2026-11-29T10:15:00.000Z' } },
      { settings },
    )
    expect(m.alternates).toEqual({ canonical: '/ru/banki/x/', languages: { uz: '/uz/banklar/x/', ru: '/ru/banki/x/', 'x-default': '/uz/banklar/x/' } })
    expect(m.robots).toEqual({ index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 })
    expect(m.openGraph).toMatchObject({
      type: 'article',
      locale: 'ru_RU',
      alternateLocale: ['uz_UZ'],
      url: '/ru/banki/x/',
      title: 'Заголовок',
      publishedTime: '2026-11-28T09:30:00+05:00',
      modifiedTime: '2026-11-29T15:15:00+05:00',
      images: [{ url: '/api/media/file/bank-1600x900.webp', width: 1600, height: 900 }],
    })
    expect(m.twitter).toMatchObject({ card: 'summary_large_image', title: 'Заголовок' })
  })
  it('noindex: qidiruv/saqlanganlar va draft rejimi', () => {
    expect(buildMetadata({ locale: 'uz', path: '/uz/qidiruv/', noindex: true }).robots).toEqual({ index: false, follow: true })
    expect(buildMetadata({ locale: 'uz', path: '/uz/' }, { draft: true }).robots).toEqual({ index: false, follow: true })
  })
  it('rasm bo‘lmasa SiteSettings.defaultOgImage, u ham bo‘lmasa logotip', () => {
    const og = (m: ReturnType<typeof buildMetadata>) => (m.openGraph as { images: { url: string }[] }).images[0].url
    expect(og(buildMetadata({ locale: 'uz', path: '/uz/' }, { settings: { ...settings, defaultOgImage: cover } }))).toBe('/api/media/file/bank-1600x900.webp')
    expect(og(buildMetadata({ locale: 'uz', path: '/uz/' }, { settings }))).toBe('/assets/puls-logo.jpg')
  })
  it('SiteSettings sarlavha shabloni', () => {
    expect(templateTitle('{name} | puls.', 'Banklar')).toEqual({ absolute: 'Banklar | puls.' })
    expect(templateTitle(null, 'Banklar')).toBe('Banklar')
  })
})

describe('sarlavha 60 belgigacha (Bing “Title too long”)', () => {
  const full = (t: ReturnType<typeof fitTitle>) => (typeof t === 'string' ? `${t} | puls.` : t?.absolute)
  it('qisqa sarlavha: shablon bilan, avvalgidek satr', () => {
    expect(fitTitle('Banklar')).toBe('Banklar')
    expect(full(fitTitle('Markaziy bank to‘rtta tashkilotni jarimaga tortdi'))).toBe('Markaziy bank to‘rtta tashkilotni jarimaga tortdi | puls.')
  })
  it('shablon bilan sig‘masa “ | puls.” tushiriladi', () => {
    const t = 'Cedar Financial O‘zbekistonda xizmat markazi ochmoqchi emas'
    expect(t.length).toBeGreaterThan(60 - 8)
    expect(fitTitle(t)).toEqual({ absolute: t })
  })
  it('sarlavhaning o‘zi uzun bo‘lsa so‘z chegarasida qisqartiriladi', () => {
    const t = 'Qirg‘iziston Milliy banki Optima Bankning 97,14% aksiyasini sotib oldi va boshqalar'
    const out = full(fitTitle(t))!
    expect(out.length).toBeLessThanOrEqual(TITLE_MAX)
    expect(out.endsWith('…')).toBe(true)
    expect(t.startsWith(out.slice(0, -1))).toBe(true)
    expect(out).not.toMatch(/\s…$/)
  })
  it('SiteSettings shabloni (absolute): uzun bo‘lsa qo‘shimcha tushadi', () => {
    expect(fitTitle({ absolute: 'Banklar | puls.' })).toEqual({ absolute: 'Banklar | puls.' })
    const name = 'O‘zbekiston Respublikasi Markaziy banki: yangiliklar va tahlil'
    expect(fitTitle({ absolute: `${name} | puls.` })).toEqual({ absolute: clipTitle(name) })
  })
  it('buildMetadata har doim 60 belgidan oshmaydigan sarlavha beradi', () => {
    for (const t of ['A', 'x'.repeat(52), 'x'.repeat(53), 'so‘z '.repeat(40)]) {
      const m = buildMetadata({ locale: 'uz', path: '/uz/', title: t })
      const out = typeof m.title === 'string' ? `${m.title} | puls.` : (m.title as { absolute: string }).absolute
      expect(out.length).toBeLessThanOrEqual(TITLE_MAX)
    }
  })
  it('OG sarlavha to‘liq qoladi', () => {
    const t = 'Qirg‘iziston Milliy banki Optima Bankning 97,14% aksiyasini sotib oldi va boshqalar'
    expect(buildMetadata({ locale: 'uz', path: '/uz/', title: t }).openGraph).toMatchObject({ title: t })
  })
})
