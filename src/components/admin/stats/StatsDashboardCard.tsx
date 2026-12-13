import type { ServerProps } from 'payload'

import { canSeeQa } from '../../../lib/qa/report'
import { fmtDay, fmtInt, fmtRatio, hasData, NO_DATA, ratio } from '../../../lib/stats/core'
import { loadSummary30 } from '../../../lib/stats/query'
import { css } from '../qa/ui'
import { STATS_TITLE, STATS_VIEW_URL } from './constants'

/** Dashboard kartasi: so‘nggi 30 kun — maqola ko‘rishlari, o‘qib chiqish %, Telegram CTA bosish, ulashish (faqat muharrir/admin). */
export async function StatsDashboardCard({ payload, user }: ServerProps) {
  if (!canSeeQa(user)) return null
  const s = await loadSummary30(payload)
  const t = s.totals
  const has = (m: Parameters<typeof hasData>[1]) => hasData(s.since, m, s.to)
  const items = [
    { id: 'tiles', n: has('pageview') ? fmtInt(t.views.total) : NO_DATA, label: 'Maqola ko‘rishlari' },
    { id: 'tiles', n: has('read_complete') ? fmtRatio(ratio(t.readComplete, t.readBase)) : NO_DATA, label: 'O‘qib chiqish' },
    { id: 'tiles', n: has('article_cta_click') ? fmtInt(t.ctaClicks) : NO_DATA, label: 'Telegram CTA bosish' },
    { id: 'tiles', n: has('share_click') ? fmtInt(t.shares) : NO_DATA, label: 'Ulashishlar' },
  ]
  return (
    <div style={{ marginBottom: 24 }}>
      <style>{css}</style>
      <h3 style={{ margin: '0 0 4px' }}>
        <a href={STATS_VIEW_URL} style={{ color: 'var(--theme-text)' }}>{STATS_TITLE} →</a>
      </h3>
      <div className="qa-muted">
        So‘nggi 30 kun ({fmtDay(s.from)} — {fmtDay(s.to)}) · raqamlar quyi chegara (DNT/GPC, bloklovchilar va botlar sanalmaydi)
      </div>
      <nav className="qa-summary" aria-label={STATS_TITLE}>
        {items.map((i) => (
          <a key={i.label} href={`${STATS_VIEW_URL}#${i.id}`}>
            <strong>{i.n}</strong>
            <span>{i.label}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}
