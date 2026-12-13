import Link from 'next/link'

import type { Dictionary } from '@/lib/dictionaries'
import type { Locale } from '@/lib/i18n'
import { EDITORIAL_SLUG, FOUNDER_SLUG, href, TELEGRAM_URL } from '@/lib/routes'

/** V26: footer.v5-footer */
export function SiteFooter({ locale, t }: { locale: Locale; t: Dictionary }) {
  const f = t.footer
  return (
    <footer className="v5-footer">
      <div className="v5-footer-top">
        <div className="v5-footer-col">
          <Link className="v5-footer-brand" href={href(locale)}>
            puls.
          </Link>
          <p className="v5-sub">{f.about}</p>
          <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" data-channel="" data-p7-placement="footer">
            @pulsnotes
          </a>
        </div>
        <div className="v5-footer-col">
          <h2>{f.publication}</h2>
          <Link href={href(locale, 'news')}>{f.news}</Link>
          <Link href={href(locale, 'analysis')}>{f.analysis}</Link>
          <Link href={href(locale, 'explainers')}>{f.explainers}</Link>
          <Link href={href(locale, 'digest')}>{f.digestArchive}</Link>
          {/* V26: #/author/editorial — mualliflar indeks sahifasi yo‘q (/{til}/authors/ 404 edi). */}
          <Link href={href(locale, 'authors', EDITORIAL_SLUG)}>{f.authors}</Link>
        </div>
        <div className="v5-footer-col">
          <h2>{f.products}</h2>
          <Link href={href(locale, 'mypuls')}>{f.mypuls}</Link>
          <Link href={href(locale, 'saved')}>{f.saved}</Link>
          <Link href={href(locale, 'topics')}>{f.followTopics}</Link>
          <Link href={href(locale, 'data')}>{f.data}</Link>
          <Link href={href(locale, 'premium')}>{f.premium}</Link>
        </div>
        <div className="v5-footer-col">
          <h2>{f.aboutPuls}</h2>
          <Link href={href(locale, 'about')}>{f.project}</Link>
          <Link href={href(locale, 'authors', FOUNDER_SLUG)}>{f.founder}</Link>
          <Link href={href(locale, 'policy')}>{f.policy}</Link>
          <Link href={href(locale, 'corrections')}>{f.corrections}</Link>
          <Link href={href(locale, 'contact')}>{f.contact}</Link>
        </div>
      </div>
      <div className="v5-footer-bottom">
        <span>puls.</span>
      </div>
    </footer>
  )
}
