import type { Metadata } from 'next'

import { NotFoundPage } from '@/components/site/NotFoundPage'
import { getDictionary } from '@/lib/dictionaries'
import { defaultLocale, isLocale } from '@/lib/i18n'
import { notFoundMetadata } from '@/lib/seo'

// Hali mavjud bo‘lmagan har qanday manzil sayt qobig‘i ichida haqiqiy 404 oladi.
// ISR (bo‘sh generateStaticParams): NotFoundPage faqat statik/ISR renderda server HTML’ida qobiqni saqlaydi.
export function generateStaticParams() {
  return []
}

// V26: “Sahifa topilmadi | puls.”; indekslanmaydi.
export async function generateMetadata(props: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await props.params
  return notFoundMetadata(getDictionary(isLocale(lang) ? lang : defaultLocale).notFound)
}

export default async function CatchAll(props: { params: Promise<{ lang: string }> }) {
  const { lang } = await props.params
  return <NotFoundPage locale={isLocale(lang) ? lang : defaultLocale} />
}
