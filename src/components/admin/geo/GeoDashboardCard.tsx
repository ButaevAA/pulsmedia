import type { ServerProps } from 'payload'

import { TARGET_TOTAL } from '../../../lib/geo/benchmark'
import { loadGeoCounts } from '../../../lib/geo/load'
import { canSeeQa } from '../../../lib/qa/report'
import { css } from '../qa/ui'
import { GEO_TITLE, GEO_VIEW_URL } from './constants'

/** Dashboard kartasi: benchmark registri va o‘tkazishlar soni, GEO Analytics’ga havola (faqat muharrir/admin). */
export async function GeoDashboardCard({ payload, user }: ServerProps) {
  if (!canSeeQa(user)) return null
  const c = await loadGeoCounts(payload)
  const items = [
    { id: 'registry', n: `${c.approved} / ${TARGET_TOTAL}`, label: c.approved >= TARGET_TOTAL ? 'Tasdiqlangan promptlar' : 'Tasdiqlangan promptlar · to‘liq emas' },
    { id: 'registry', n: String(c.drafts), label: 'Qoralama navbati' },
    { id: 'sources', n: String(c.runs), label: 'Benchmark o‘tkazishlari' },
    { id: 'review', n: String(c.responses), label: 'Benchmark javoblari' },
  ]
  return (
    <div style={{ marginBottom: 24 }}>
      <style>{css}</style>
      <h3 style={{ margin: '0 0 4px' }}>
        <a href={GEO_VIEW_URL} style={{ color: 'var(--theme-text)' }}>{GEO_TITLE} →</a>
      </h3>
      <div className="qa-muted">AI platformalar API’lari: ulanmagan · Search Console / Bing / Yandex: ulanmagan</div>
      <nav className="qa-summary" aria-label={GEO_TITLE}>
        {items.map((i) => (
          <a key={i.label} href={`${GEO_VIEW_URL}#${i.id}`}>
            <strong>{i.n}</strong>
            <span>{i.label}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}
