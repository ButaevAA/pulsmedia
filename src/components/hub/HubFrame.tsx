import Link from 'next/link'
import type { ReactNode } from 'react'

import { MenuToggle } from '@/components/site/MenuToggle'
import { getDictionary } from '@/lib/dictionaries'
import { getHubDictionary } from '@/lib/dict-hub'
import { apiUrl, hubHref, HUB_SECTIONS, mainUrl, type HubSection } from '@/lib/hub'
import { localeMeta, type Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'

import { HubNav } from './HubNav'
import '@/styles/v26/index.css'
import '@/styles/site/lang.css'

/**
 * Knowledge Hub qobig‘i (agents.pulsnotes.uz): faqat mavjud V26 klasslari — masthead, menyu (#v5-nav), footer.
 * SiteFrame ishlatilmaydi: uning nisbiy havolalari hub hostiga qaytib kelardi. Asosiy saytga havolalar — mutlaq.
 * Analitika treker ulanmaydi.
 */
export function HubFrame({ locale, children }: { locale: Locale; children: ReactNode }) {
  const t = getDictionary(locale)
  const h = getHubDictionary(locale)
  const labels = Object.fromEntries(HUB_SECTIONS.map((s) => [s, h.sections[s].title])) as Record<HubSection, string>
  return (
    <html lang={localeMeta[locale].htmlLang}>
      <body>
        <div id="pulsnotes-public-v1">
          <a href="#v5-main" className="p7-skip">
            {t.skip}
          </a>
          <section className="p7-channel-top p11-masthead" aria-label="puls. Knowledge Hub" role="banner">
            <div className="p7-top-inner">
              <div className="p11-masthead-brand">
                <Link className="p11-masthead-wordmark" href={hubHref(locale)} aria-label={h.homeTitle}>
                  puls.
                </Link>
                <p className="p11-masthead-tagline">
                  {h.kicker} — {h.tagline}
                </p>
              </div>
              <div className="p11-masthead-tools">
                <div className="v5-header-actions p11-utility-actions">
                  <MenuToggle openLabel={t.menuOpen} closeLabel={t.menuClose} />
                </div>
                <a className="v5-btn" href={mainUrl(href(locale))}>
                  {h.footerMain}
                </a>
              </div>
            </div>
          </section>
          <HubNav
            locale={locale}
            labels={labels}
            navLabel={h.navLabel}
            languageLabel={t.language}
            searchLabel={h.sections.search.title}
            glossaryUrl={mainUrl(href(locale, 'glossary'))}
          />
          <main className="v5-main" id="v5-main" tabIndex={-1}>
            {children}
          </main>
          <footer className="v5-footer">
            <div className="v5-footer-top">
              <div className="v5-footer-col">
                <Link className="v5-footer-brand" href={hubHref(locale)}>
                  puls.
                </Link>
                <p className="v5-sub">{h.tagline}</p>
                <a href={mainUrl(href(locale))}>{h.footerMain}</a>
              </div>
              <div className="v5-footer-col">
                <h2>{h.kicker}</h2>
                <Link href={hubHref(locale, 'datasets')}>{h.sections.datasets.title}</Link>
                <Link href={hubHref(locale, 'statistics')}>{h.sections.statistics.title}</Link>
                <Link href={hubHref(locale, 'about')}>{h.sections.about.title}</Link>
              </div>
              <div className="v5-footer-col">
                <h2>{h.api}</h2>
                <a href={mainUrl(href(locale, 'developers'))}>{h.footerApi}</a>
                <a href={apiUrl('/openapi.json')}>{h.apiDocs}</a>
                <a href={mainUrl(href(locale, 'policy'))}>{h.editorialPolicy}</a>
              </div>
            </div>
            <div className="v5-footer-bottom">
              <span>puls.</span>
              <span>{h.footerLicence}</span>
            </div>
          </footer>
        </div>
      </body>
    </html>
  )
}
