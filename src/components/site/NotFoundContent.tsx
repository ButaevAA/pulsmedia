import Link from 'next/link'

import { getDictionary } from '@/lib/dictionaries'
import type { Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'

/** V26 #/xyz bilan bir xil markup. */
export function NotFoundContent({ locale }: { locale: Locale }) {
  const t = getDictionary(locale)
  return (
    <>
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">puls.</div>
          <h1>{t.notFound}</h1>
          <p>{t.notFoundText}</p>
        </div>
      </div>
      <Link className="v5-btn" href={href(locale)}>
        {t.toHome}
      </Link>
    </>
  )
}
