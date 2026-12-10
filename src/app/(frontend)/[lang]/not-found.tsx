'use client'

import { useParams } from 'next/navigation'

import { NotFoundContent } from '@/components/site/NotFoundContent'
import { defaultLocale, isLocale } from '@/lib/i18n'

// Mijoz tomonidagi 404 chegarasi. Server HTML’i — components/site/NotFoundPage.tsx.
export default function NotFound() {
  const { lang } = useParams<{ lang?: string }>() ?? {}
  return <NotFoundContent locale={isLocale(lang) ? lang : defaultLocale} />
}
