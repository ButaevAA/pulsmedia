import { NextResponse, type NextRequest } from 'next/server'

import { defaultLocale, isLocale } from '@/lib/i18n'
import { hubDecision, isHubHost } from '@/lib/hub'
import { indexNowKeyFile } from '@/lib/indexnow'
import { prefersMarkdown } from '@/lib/markdown'
import { keyForSegment, sectionKeyForSegment } from '@/lib/routes'

/**
 * Sayt manzillari uchun proxy (Next.js 16 middleware):
 *
 * 1. www.<sayt domeni> → https://<sayt domeni> (301). Faqat NEXT_PUBLIC_SITE_URL dagi domenning
 *    www varianti uchun; localhost va boshqa hostlarga tegmaydi. (Caddy ham shuni qiladi; bu —
 *    Caddy’siz deploy uchun zaxira.)
 * 2. To‘liq server 404 (sayt qobig‘i + NotFoundContent). Next.js 16.3+ da dinamik sahifa yoki
 *    [lang] layout tashlagan notFound() server HTML’ida bo‘sh `__next_error__` qobig‘ini beradi
 *    (qarang: components/site/NotFoundPage.tsx). Shuning uchun quyidagilar ISR’li [...rest]
 *    marshrutiga ichki rewrite qilinadi (URL o‘zgarmaydi, javob — 404 statusi):
 *    - noma’lum til: /xx/, /xx/yy/ (tilsiz, zaxiralanmagan birinchi bo‘lak);
 *    - noma’lum bir bo‘lakli manzil: /{til}/xyz/ (routes.ts dagi pathSegments’da yo‘q);
 *    - ichki manzillarga to‘g‘ridan-to‘g‘ri kirish: /{til}/_/..., /{til}/{bo‘lim}/_p/N/.
 * 3. Ro‘yxat sahifalari (bo‘limlar, lenta, janrlar, muharrir tanlovi): /{til}/{bo‘lim}/ va ?page=N →
 *    ISR’li [section]/%5Fp/[page] marshruti (1-sahifa /_p/1/), chegaradan tashqari sahifa (?page=999)
 *    sayt qobig‘i bilan haqiqiy 404 oladi.
 * 4. Maqola uchun Accept muzokarasi (bir xil URL, PLAN.md 12.3 PR 11): /{til}/{bo‘lim}/{slug}/ ga
 *    text/markdown’ni text/html’dan aniq ustun qo‘ygan so‘rov ichki /_md/{til}/{bo‘lim}/{slug}/
 *    marshrutiga rewrite qilinadi; HTML javobga `Vary: Accept`. User-Agent hech qachon hisobga olinmaydi.
 *    /_md/... ga tashqaridan to‘g‘ridan-to‘g‘ri kirish → 404 (2a: `_md` til emas).
 * 5. Knowledge Hub (PLAN.md 12.3 PR 13): HUB_HOST yoki `agents.` bilan boshlanadigan hostda qaror lib/hub.ts dagi
 *    hubDecision()’da — hub sahifalari ichki /_hub/... marshrutlariga rewrite, qolgani 301 asosiy saytga.
 *    /_hub/... ga to‘g‘ridan-to‘g‘ri kirish istalgan hostda → 404 (`_hub` til emas).
 */

/**
 * Tilsiz, lekin haqiqiy birinchi bo‘laklar (sayt ildizidagi marshrutlar va public/ papkalari).
 * Nuqtali oxirgi bo‘lakli manzillar (fayllar: /favicon.ico, /sitemap.xml) ham o‘tkaziladi.
 */
const RESERVED_ROOTS = new Set(['admin', 'api', '_next', 'assets', 'preview', 'healthz', 'rss', 'feed', 'sitemap', 'robots', 'news-sitemap', '.well-known'])

/** Hamma noma’lum manzillar bitta ISR kesh yozuviga tushadi. */
const notFoundPath = (lang: string) => `/${lang}/_/_/_/`

/** Sahifalanadigan ro‘yxatlar (views/listing.tsx dagi PAGINATED_KEYS bilan bir xil). */
const PAGINATED = new Set(['news', 'analysis', 'explainers'])

function siteHost(): string | null {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL || '').hostname || null
  } catch {
    return null
  }
}

function rewriteTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone()
  url.pathname = pathname
  url.search = ''
  return NextResponse.rewrite(url)
}

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

function hubProxy(request: NextRequest) {
  const d = hubDecision(request.nextUrl.pathname, request.nextUrl.search)
  if (d.kind === 'next') return NextResponse.next()
  if (d.kind === 'notfound') return rewriteTo(request, notFoundPath(defaultLocale))
  if (d.kind === 'redirect') return NextResponse.redirect(new URL(d.location, request.nextUrl), d.status)
  const url = request.nextUrl.clone()
  url.pathname = d.pathname
  return NextResponse.rewrite(url)
}

/** Buzilgan percent-encoding (masalan /uz/banklar/%E0%A4%A/): Next parametrlarni ochishda 500 beradi. */
function malformedPath(pathname: string): boolean {
  try {
    decodeURIComponent(pathname)
    return false
  } catch {
    return true
  }
}

export function proxy(request: NextRequest) {
  // 0. Buzilgan URL kodlash → 4xx (hech qachon 500): Public API’da JSON 400, saytda sayt qobig‘i bilan 404.
  const malformed = malformedPath(request.nextUrl.pathname)
  if (request.nextUrl.pathname.startsWith('/api/')) {
    if (!malformed) return NextResponse.next()
    return NextResponse.json(
      { error: { code: 'bad_request', message: 'Malformed percent-encoding in the URL path.' } },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (malformed) return rewriteTo(request, notFoundPath(defaultLocale))

  // 5. Knowledge Hub hosti — o‘z qoidalari bilan (asosiy sayt qoidalariga tushmaydi).
  if (isHubHost(request.headers.get('host'))) return hubProxy(request)

  // 1. www → apex (faqat production domeni; localhost’da hech qachon).
  const host = (request.headers.get('host') || '').split(':')[0]!.toLowerCase()
  const apex = siteHost()
  if (apex && apex !== 'localhost' && host === `www.${apex}`) {
    const url = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${apex}`)
    return NextResponse.redirect(url, 301)
  }

  // IndexNow kalit fayli /{INDEXNOW_KEY}.txt (kalit yo‘q bo‘lsa — oddiy 404).
  const keyFile = indexNowKeyFile(request.nextUrl.pathname)
  if (keyFile) return keyFile

  const parts = request.nextUrl.pathname.split('/').filter(Boolean)
  const [lang, segment, ...more] = parts
  if (!lang) return NextResponse.next()

  // 5. Hub’ning ichki marshrutlari faqat hub hostidan rewrite orqali (fayllar ham: /_hub/robots.txt).
  if (lang === '_hub') return rewriteTo(request, notFoundPath(defaultLocale))

  // 2a. Noma’lum til (/xx/...). Fayllar (nuqtali) va zaxiralangan bo‘laklarga tegilmaydi.
  // /_md/... (Markdown ichki marshruti) ham shu yerda 404 oladi: unga faqat 4-banddagi rewrite olib boradi.
  if (!isLocale(lang)) {
    if (RESERVED_ROOTS.has(lang) || parts[parts.length - 1]!.includes('.')) return NextResponse.next()
    return rewriteTo(request, notFoundPath(defaultLocale))
  }
  if (!segment) return NextResponse.next()

  // 2c. Ichki manzillarga tashqaridan kirish.
  if (segment === '_' || more[0] === '_p') return rewriteTo(request, notFoundPath(lang))

  // 4. Maqola: HTML yoki Markdown (Accept bo‘yicha).
  if (more.length === 1 && !more[0]!.includes('.') && sectionKeyForSegment(lang, decode(segment))) {
    const res = prefersMarkdown(request.headers.get('accept')) ? rewriteTo(request, `/_md/${lang}/${segment}/${more[0]}/`) : NextResponse.next()
    res.headers.set('Vary', 'Accept')
    return res
  }
  if (more.length) return NextResponse.next()

  const decoded = decode(segment)
  // /{til}/rss.xml kabi fayllar — o‘z route’lari bor.
  if (decoded.includes('.')) return NextResponse.next()
  const key = keyForSegment(lang, decoded)
  // 2b. Noma’lum bir bo‘lakli manzil.
  if (!key) return rewriteTo(request, notFoundPath(lang))

  // 3. Ro‘yxatlar ISR orqali: ?page=N (N ≥ 2) → /_p/N/, 1-sahifa (page yo‘q yoki 1) → /_p/1/.
  // 1-sahifa ham keshdan beriladi: ilgari u har tashrifda serverda qayta yig‘ilardi (menyu sekinligi).
  const page = request.nextUrl.searchParams.get('page')
  const paginated = PAGINATED.has(key) || !!sectionKeyForSegment(lang, decoded)
  if (page && /^\d+$/.test(page) && Number(page) >= 2 && paginated) {
    // Juda katta raqam — bunday sahifa yo‘q (kesh yozuvlari ko‘paymasin).
    if (page.length > 6) return rewriteTo(request, notFoundPath(lang))
    return rewriteTo(request, `/${lang}/${segment}/_p/${Number(page)}/`)
  }
  if (paginated || key === 'editors') return rewriteTo(request, `/${lang}/${segment}/_p/1/`)
  return NextResponse.next()
}

export const config = {
  // Admin, API (katta media yuklash tanasi proxy orqali o‘tmasin), Next statik fayllari va
  // /healthz/ proxy’dan o‘tmaydi.
  // Istisno: /api/v1/ (faqat GET, kichik so‘rovlar) — faqat buzilgan URL kodlashni 400 ga aylantirish uchun.
  matcher: ['/((?!api/|api$|admin|_next/|healthz).*)', '/api/v1/:path*'],
}
