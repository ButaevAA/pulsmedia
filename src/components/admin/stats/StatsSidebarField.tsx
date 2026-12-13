import type { UIFieldServerProps } from 'payload'

import { canSeeQa } from '../../../lib/qa/report'
import { fmtInt, NO_DATA } from '../../../lib/stats/core'
import { loadArticleViews30 } from '../../../lib/stats/query'
import { statsArticleUrl } from './constants'

/**
 * Articles tahrir sahifasi yon paneli (`ui` maydon, DB’ga ta’sir qilmaydi): “Statistika (30 kun): N ko‘rish · havola”.
 * Faqat saqlangan hujjatda va faqat muharrir/admin uchun; boshqalarga hech narsa chiqmaydi.
 */
export async function StatsSidebarField({ id, req, payload }: UIFieldServerProps) {
  if (id == null || id === '' || !canSeeQa(req?.user)) return null
  const r = await loadArticleViews30(payload, String(id)).catch(() => null)
  const text = r == null ? 'xatolik' : r.views == null ? NO_DATA : `${fmtInt(r.views)} ko‘rish`
  return (
    <div className="field-type" style={{ marginBottom: 'var(--base, 20px)', fontSize: 13 }} data-testid="article-stats-panel">
      <div className="field-label" style={{ marginBottom: 4 }}>Statistika (30 kun)</div>
      <div>
        <strong>{text}</strong>
        {' · '}
        <a href={statsArticleUrl(id)}>to‘liq statistika →</a>
      </div>
    </div>
  )
}
