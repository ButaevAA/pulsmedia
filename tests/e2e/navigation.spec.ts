/**
 * AC-01, AC-02: har tilda bosh sahifa, asosiy menyu va footer havolalari — 200, <html lang>, bitta <h1>,
 * slash bilan canonical, o‘zaro hreflang, JSON-LD; til almashtirgich sahifani saqlaydi; 404 sayt qobig‘i bilan; / → /uz/.
 */
import { expect, test, type APIRequestContext } from '@playwright/test'

import { BASE, LOCALES, parsePage, pathOf } from './helpers'

type Page = { status: number; html: string; info: ReturnType<typeof parsePage> }
const cache = new Map<string, Promise<Page>>()
const fetchPage = (request: APIRequestContext, path: string) => {
  if (!cache.has(path))
    cache.set(
      path,
      request.get(`${BASE}${path}`, { maxRedirects: 0 }).then(async (r) => {
        const html = await r.text()
        return { status: r.status(), html, info: parsePage(html) }
      }),
    )
  return cache.get(path)!
}

/** Sahifaning SEO va tuzilma muammolari ro‘yxati (bo‘sh — hammasi joyida). */
async function pageProblems(request: APIRequestContext, path: string, locale: string): Promise<string[]> {
  const p = await fetchPage(request, path)
  const out: string[] = []
  if (p.status !== 200) return [`${path}: status ${p.status}`]
  const i = p.info
  if (i.lang !== locale) out.push(`${path}: <html lang="${i.lang}"> (kutilgan ${locale})`)
  if (i.h1Count !== 1) out.push(`${path}: ${i.h1Count} ta <h1>`)
  if (!i.canonical) out.push(`${path}: canonical yo‘q`)
  else if (!new URL(i.canonical).pathname.endsWith('/')) out.push(`${path}: canonical slash’siz ${i.canonical}`)
  for (const [n, raw] of i.ld.entries()) {
    try {
      JSON.parse(raw)
    } catch (e) {
      out.push(`${path}: JSON-LD #${n} parse xatosi (${(e as Error).message})`)
    }
  }
  // O‘zaro hreflang: har muqobil sahifa shu sahifaga qaytib ishora qilishi kerak.
  const self = i.canonical ? pathOf(i.canonical) : path
  for (const alt of i.alternates.filter((x) => x.lang !== 'x-default' && x.lang !== locale)) {
    const altPath = pathOf(alt.href)
    const other = await fetchPage(request, altPath)
    if (other.status !== 200) {
      out.push(`${path}: hreflang ${alt.lang} → ${altPath} status ${other.status}`)
      continue
    }
    if (!other.info.alternates.some((x) => x.lang === locale && pathOf(x.href) === self))
      out.push(`${path}: hreflang ${alt.lang} → ${altPath} qaytuvchi hreflang ${locale}=${self} yo‘q (bor: ${other.info.alternates.map((x) => `${x.lang}=${pathOf(x.href)}`).join(', ')})`)
  }
  return out
}

for (const locale of LOCALES) {
  test(`${locale}: bosh sahifa, menyu va footer havolalari`, async ({ request }) => {
    const home = await fetchPage(request, `/${locale}/`)
    expect(home.status).toBe(200)
    const internal = (links: string[]) => links.filter((h) => h.startsWith(`/${locale}/`))
    const nav = internal(home.info.navLinks)
    const footer = internal(home.info.footerLinks)
    expect(nav.length, 'asosiy menyuda havolalar').toBeGreaterThan(5)
    expect(footer.length, 'footerda havolalar').toBeGreaterThan(5)
    const paths = [...new Set([`/${locale}/`, ...nav, ...footer])]
    const problems: string[] = []
    for (const path of paths) problems.push(...(await pageProblems(request, path, locale)))
    test.info().annotations.push({ type: 'checked', description: `${paths.length} sahifa` })
    expect(problems, problems.join('\n')).toEqual([])
  })
}

test('til almashtirgich brauzerda sahifani saqlaydi (hreflang bor tillarda)', async ({ page }) => {
  const problems: string[] = []
  for (const path of ['/uz/banklar/', '/uz/authors/abdulla-butaev/', '/ru/authors/abdulla-butaev/', '/uz/valyuta/usd/', '/en/currency/eur/', '/uz/data/']) {
    await page.goto(path)
    await page.locator('details.p26-lang summary').first().click()
    const alternates = await page.$$eval('link[rel="alternate"][hreflang]', (ls) => ls.map((l) => ({ lang: l.getAttribute('hreflang')!, path: new URL((l as HTMLLinkElement).href).pathname })))
    const links = await page.$$eval('details.p26-lang a[hreflang]', (as) => as.map((a) => ({ lang: a.getAttribute('hreflang')!, path: new URL((a as HTMLAnchorElement).href).pathname })))
    for (const alt of alternates.filter((x) => x.lang !== 'x-default')) {
      const link = links.find((x) => x.lang === alt.lang)
      if (link?.path !== alt.path) problems.push(`${path}: ${alt.lang} → ${link?.path} (hreflang ${alt.path})`)
    }
  }
  expect(problems, problems.join('\n')).toEqual([])
  // Haqiqiy bosish: muallif sahifasi uz → ru.
  await page.goto('/uz/authors/abdulla-butaev/')
  await page.locator('details.p26-lang summary').first().click()
  await page.locator('details.p26-lang a[hreflang="ru"]').first().click()
  await expect(page).toHaveURL(/\/ru\/authors\/abdulla-butaev\/$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
})

test('404: noma’lum til va noma’lum slug — sayt qobig‘i bilan', async ({ request }) => {
  for (const path of ['/xx/', '/uz/banklar/bunday-maqola-yoq-e2e/', '/ru/nesushchestvuyushchaya-e2e/', '/en/topic/no-such-topic-e2e/']) {
    const res = await request.get(`${BASE}${path}`, { maxRedirects: 0 })
    expect(res.status(), path).toBe(404)
    const info = parsePage(await res.text())
    expect(info.hasShell, `${path}: sayt qobig‘i (menyu + footer)`).toBe(true)
  }
})

test('/ → /uz/', async ({ request }) => {
  const res = await request.get(`${BASE}/`, { maxRedirects: 0 })
  expect([301, 302, 307, 308]).toContain(res.status())
  expect(pathOf(res.headers()['location'] ?? '')).toBe('/uz/')
})
