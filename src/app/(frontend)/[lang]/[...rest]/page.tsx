import { NotFoundPage } from '@/components/site/NotFoundPage'
import { defaultLocale, isLocale } from '@/lib/i18n'

// Hali mavjud bo‘lmagan har qanday manzil sayt qobig‘i ichida haqiqiy 404 oladi.
// ISR (bo‘sh generateStaticParams): NotFoundPage faqat statik/ISR renderda server HTML’ida qobiqni saqlaydi.
export function generateStaticParams() {
  return []
}

export default async function CatchAll(props: { params: Promise<{ lang: string }> }) {
  const { lang } = await props.params
  return <NotFoundPage locale={isLocale(lang) ? lang : defaultLocale} />
}
