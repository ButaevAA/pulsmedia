import { NextResponse, type NextRequest } from 'next/server'

import { isLocale } from '@/lib/i18n'
import { keyForSegment } from '@/lib/routes'

/**
 * Noma’lum bir bo‘lakli manzillar (/{til}/xyz/) uchun to‘liq server 404.
 *
 * /{til}/{bo‘lak}/ — [section] marshruti, u searchParams o‘qigani uchun dinamik. Next.js 16.5 da
 * dinamik sahifa tashlagan notFound() server HTML’ida bo‘sh `__next_error__` qobig‘ini beradi
 * (qarang: components/site/NotFoundPage.tsx). Shuning uchun ma’lum bo‘lmagan bo‘lakni (routes.ts
 * dagi pathSegments’da yo‘q) ISR’li [...rest] marshrutiga ichki rewrite qilamiz: URL o‘zgarmaydi,
 * javob — 404 statusi + sayt qobig‘i + NotFoundContent. Hamma noma’lum bo‘laklar bitta kesh
 * yozuviga tushadi.
 */
export function proxy(request: NextRequest) {
  const [lang, segment, ...more] = request.nextUrl.pathname.split('/').filter(Boolean)
  if (more.length || !segment || !isLocale(lang)) return NextResponse.next()
  let decoded: string
  try {
    decoded = decodeURIComponent(segment)
  } catch {
    decoded = segment
  }
  if (keyForSegment(lang, decoded)) return NextResponse.next()
  const url = request.nextUrl.clone()
  url.pathname = `/${lang}/_/_/_/`
  return NextResponse.rewrite(url)
}

export const config = {
  // Faqat /{til}/{bo‘lak}/ (admin, api, _next va fayllar bu shaklga tushmaydi yoki tilsiz).
  matcher: ['/:lang(uz|ru|en)/:segment'],
}
