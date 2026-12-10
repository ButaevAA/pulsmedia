import type { ReactNode } from 'react'

import { getCbuRates } from '@/lib/cbu'
import { getDictionary } from '@/lib/dictionaries'
import { localeMeta, type Locale } from '@/lib/i18n'
import { defaultTopicLinks } from '@/lib/topics-default'

import { ContextBar } from './ContextBar'
import { MainNav } from './MainNav'
import { Masthead } from './Masthead'
import { ShellRoot } from './ShellRoot'
import { SiteFooter } from './SiteFooter'
import { VisitStamp } from '../reader/VisitStamp'
import '@/styles/v26/index.css'
import '@/styles/site/lang.css'
import '@/styles/site/article.css'

/** Butun sayt qobig‘i (V26): html/body, masthead, menyu, kontekst paneli, footer. */
export async function SiteFrame({ locale, children }: { locale: Locale; children: ReactNode }) {
  const t = getDictionary(locale)
  const rates = await getCbuRates()
  return (
    <html lang={localeMeta[locale].htmlLang}>
      <body>
        <ShellRoot
          locale={locale}
          before={
            <>
              <a href="#v5-main" className="p7-skip">
                {t.skip}
              </a>
              <Masthead locale={locale} t={t} />
              <MainNav locale={locale} t={t} />
            </>
          }
          context={<ContextBar locale={locale} t={t} rates={rates} topics={defaultTopicLinks(locale, t.currencyRates)} />}
        >
          <main className="v5-main" id="v5-main" tabIndex={-1}>
            {children}
          </main>
          <SiteFooter locale={locale} t={t} />
          <div id="v5-toast" className="v5-toast" role="status" aria-live="polite" hidden />
          <VisitStamp />
        </ShellRoot>
      </body>
    </html>
  )
}
