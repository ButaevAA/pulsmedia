import type { ServerProps } from 'payload'

import { loadQaReport } from '../../../lib/qa/load'
import { canSeeQa, reportCounts } from '../../../lib/qa/report'
import { QA_TITLE, QA_VIEW_URL } from './constants'
import { css } from './ui'

/** Dashboard tepasidagi qisqa karta: ish ro‘yxatidagi sonlar va ko‘rinishga havolalar (faqat muharrir/admin). */
export async function QaDashboardCard({ payload, user }: ServerProps) {
  if (!canSeeQa(user)) return null
  const c = reportCounts(await loadQaReport(payload))
  const items = [
    { id: 'translations', n: c.translations, label: 'Yetishmayotgan tarjimalar' },
    { id: 'readiness', n: c.readiness, label: 'Tayyorlik muammolari' },
    { id: 'metadata', n: c.metadata, label: 'Metadata muammolari' },
    { id: 'links', n: c.brokenLinks, label: 'Singan ichki havolalar' },
    { id: 'stale', n: c.stale, label: 'Qayta tekshirish kerak' },
  ]
  return (
    <div style={{ marginBottom: 24 }}>
      <style>{css}</style>
      <h3 style={{ margin: '0 0 4px' }}>
        <a href={QA_VIEW_URL} style={{ color: 'var(--theme-text)' }}>{QA_TITLE} ish ro‘yxati →</a>
      </h3>
      <div className="qa-muted">Indekslash: {c.indexingEnabled ? 'yoqilgan' : 'o‘chiq'} · Search Console: ulanmagan</div>
      <nav className="qa-summary" aria-label={QA_TITLE}>
        {items.map((i) => (
          <a key={i.id} href={`${QA_VIEW_URL}#${i.id}`}>
            <strong>{i.n}</strong>
            <span>{i.label}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}
