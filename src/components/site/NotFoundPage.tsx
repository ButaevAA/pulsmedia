import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import type { Locale } from '@/lib/i18n'

import { NotFoundContent } from './NotFoundContent'

function Signal404(): never {
  notFound()
}

/**
 * Sahifa ichidan 404 (notFound() o‘rniga).
 *
 * Next.js 16.3+ da sahifa tashlagan notFound() server HTML’ida bo‘sh
 * `<html id="__next_error__">` qobig‘ini beradi: React serverda error boundary’ni
 * ishlatmaydi, app-render esa 404 ni hardcoded xato qobig‘i bilan render qiladi
 * (upstream: vercel/next.js#99287, #99793; 16.2.5 dagi tuzatish #94037 da qaytarilgan).
 * notFound() Suspense ichida tashlansa, ISR/statik render 404 statusini qo‘yadi va
 * Suspense’dan tashqaridagi hamma narsa (sayt qobig‘i) saqlanadi; fallback — 404 matni.
 * Brauzerda esa xato [lang]/not-found.tsx chegarasiga yetadi (bir xil markup).
 * Faqat ISR/statik marshrutlarda ishlating: dinamik renderda status 200 bo‘lib qoladi.
 */
export function NotFoundPage({ locale }: { locale: Locale }) {
  return (
    <Suspense fallback={<NotFoundContent locale={locale} />}>
      <Signal404 />
    </Suspense>
  )
}
