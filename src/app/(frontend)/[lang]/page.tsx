import Link from 'next/link'

import { isLocale } from '@/lib/i18n'

// 1-bosqich: faqat poydevorni tekshirish uchun vaqtinchalik sahifa.
// Haqiqiy bosh sahifa 2–4-bosqichlarda V26 markup’i bilan quriladi.
export default async function HomePlaceholder(props: { params: Promise<{ lang: string }> }) {
  const { lang } = await props.params
  if (!isLocale(lang)) return null

  return (
    <header className="v5-header">
      <div>
        <Link href={`/${lang}/`} className="v5-wordmark" aria-label="puls bosh sahifasi">
          puls.
        </Link>
        <div className="v5-tagline">Banklar, to‘lovlar va fintex.</div>
      </div>
    </header>
  )
}
