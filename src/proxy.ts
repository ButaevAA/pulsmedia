import { NextResponse, type NextRequest } from 'next/server'

import { defaultLocale, isLocale } from '@/lib/i18n'
import { indexNowKeyFile } from '@/lib/indexnow'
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
 * 3. Ro‘yxat sahifalari: /{til}/{bo‘lim}/?page=N (N ≥ 2) → ISR’li [section]/%5Fp/[page] marshruti,
 *    chegaradan tashqari sahifa (?page=999) ham sayt qobig‘i bilan haqiqiy 404 oladi.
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

export function proxy(request: NextRequest) {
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

  // 2a. Noma’lum til (/xx/...). Fayllar (nuqtali) va zaxiralangan bo‘laklarga tegilmaydi.
  if (!isLocale(lang)) {
    if (RESERVED_ROOTS.has(lang) || parts[parts.length - 1]!.includes('.')) return NextResponse.next()
    return rewriteTo(request, notFoundPath(defaultLocale))
  }
  if (!segment) return NextResponse.next()

  // 2c. Ichki manzillarga tashqaridan kirish.
  if (segment === '_' || more[0] === '_p') return rewriteTo(request, notFoundPath(lang))
  if (more.length) return NextResponse.next()

  const decoded = decode(segment)
  // /{til}/rss.xml kabi fayllar — o‘z route’lari bor.
  if (decoded.includes('.')) return NextResponse.next()
  const key = keyForSegment(lang, decoded)
  // 2b. Noma’lum bir bo‘lakli manzil.
  if (!key) return rewriteTo(request, notFoundPath(lang))

  // 3. ?page=N (N ≥ 2) → ISR ro‘yxat sahifasi.
  const page = request.nextUrl.searchParams.get('page')
  if (page && /^\d+$/.test(page) && Number(page) >= 2 && (PAGINATED.has(key) || sectionKeyForSegment(lang, decoded))) {
    // Juda katta raqam — bunday sahifa yo‘q (kesh yozuvlari ko‘paymasin).
    if (page.length > 6) return rewriteTo(request, notFoundPath(lang))
    return rewriteTo(request, `/${lang}/${segment}/_p/${Number(page)}/`)
  }
  return NextResponse.next()
}

export const config = {
  // Admin, API (katta media yuklash tanasi proxy orqali o‘tmasin), Next statik fayllari va
  // /healthz/ proxy’dan o‘tmaydi.
  matcher: ['/((?!api/|api$|admin|_next/|healthz).*)'],
}
