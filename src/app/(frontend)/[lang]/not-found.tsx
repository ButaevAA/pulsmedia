import Link from 'next/link'

import { getDictionary } from '@/lib/dictionaries'

// V26 #/xyz bilan bir xil markup. Next.js not-found’ga til parametrini bermaydi, shuning uchun o‘zbekcha.
export default function NotFound() {
  const t = getDictionary('uz')
  return (
    <>
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">puls.</div>
          <h1>{t.notFound}</h1>
          <p>{t.notFoundText}</p>
        </div>
      </div>
      <Link className="v5-btn" href="/uz/">
        {t.toHome}
      </Link>
    </>
  )
}
