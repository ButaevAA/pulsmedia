import { NextResponse, type NextRequest } from 'next/server'

import { isLocale } from '@/lib/i18n'
import { indexNowKeyFile } from '@/lib/indexnow'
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
  // IndexNow kalit fayli /{INDEXNOW_KEY}.txt (kalit yo‘q bo‘lsa — oddiy 404).
  const keyFile = indexNowKeyFile(request.nextUrl.pathname)
  if (keyFile) return keyFile
  const [lang, segment, ...more] = request.nextUrl.pathname.split('/').filter(Boolean)
  // /{til}/rss.xml — til RSS lentasi (alohida route), 404 ga yo‘naltirilmaydi.
  if (more.length || !segment || !isLocale(lang) || segment === 'rss.xml') return NextResponse.next()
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
  // + ildizdagi /{kalit}.txt (IndexNow kalit fayli).
  matcher: ['/:lang(uz|ru|en)/:segment', '/:file([A-Za-z0-9-]+\\.txt)'],
}
