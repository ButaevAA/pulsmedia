'use client'

import { useConfig, useDocumentInfo, useField, useFormFields } from '@payloadcms/ui'
import type { JSONFieldClientComponent } from 'payload'
import { useEffect, useState } from 'react'

import type { Locale } from '../../lib/i18n'
import { REVIEW_NOTE_MIN, SCORE_MIN, type GateResult, type GateState } from '../../lib/quality-gate'
import { localeStatuses, publishIssues, type Issue, type LocaleStatus, type Readiness } from '../../lib/readiness'
import type { Criterion, LocaleScore, Scores } from '../../lib/seo-geo-score'

const STATUS: Record<LocaleStatus['status'], { label: string; color: string; hint: string }> = {
  ready: { label: 'Tayyor', color: '#1f7a4d', hint: 'Nashr qilish mumkin.' },
  review: { label: 'Tekshirish kerak', color: '#a86a00', hint: 'Nashr bloklanmaydi, lekin ogohlantirishlarni ko‘rib chiqing.' },
  fix: { label: 'Tuzatish kerak', color: '#b42318', hint: 'Quyidagilar tuzatilmaguncha nashr qilib bo‘lmaydi.' },
  excluded: { label: 'Nashr qilinmaydi (istisno)', color: '#667085', hint: '' },
}
const WORKFLOW: Record<string, string> = { draft: 'Draft', in_review: 'Tahrirda', approved: 'Tasdiqlangan' }
const TZ = 'Asia/Samarkand'
const fmt = (iso: string) => new Date(iso).toLocaleString('uz-UZ', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' })

const Badge = ({ status }: { status: LocaleStatus['status'] }) => (
  <span style={{ background: STATUS[status].color, color: '#fff', borderRadius: 999, padding: '2px 10px', fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap' }}>
    {STATUS[status].label}
  </span>
)

const List = ({ title, items, color }: { title: string; items: Issue[]; color: string }) =>
  items.length ? (
    <div style={{ marginTop: 8 }}>
      <strong style={{ color, fontSize: 13 }}>{title}</strong>
      <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
        {items.map((i, n) => (
          <li key={n}>{i.message}</li>
        ))}
      </ul>
    </div>
  ) : null

const GATE: Record<GateResult, { label: string; color: string }> = {
  pass: { label: 'Ball yetarli', color: '#1f7a4d' },
  override: { label: 'Tahrirchi bahosi bilan', color: '#a86a00' },
  blocked: { label: 'Nashr to‘xtaydi', color: '#b42318' },
}
const num = (n: number | null | undefined) => (n == null ? '—' : String(Math.round(n * 100) / 100))
const scoreColor = (n: number | null | undefined) => (n == null ? '#667085' : n >= SCORE_MIN ? '#1f7a4d' : '#b42318')

const ScoreBox = ({ label, auto, editor }: { label: string; auto: number | null | undefined; editor: number | null | undefined }) => (
  <div style={{ border: `1px solid ${scoreColor(auto)}`, borderRadius: 6, padding: '6px 10px', minWidth: 120 }}>
    <div style={{ fontSize: 12, opacity: 0.75 }}>{label}</div>
    <div style={{ fontSize: 20, fontWeight: 700, color: scoreColor(auto) }}>{num(auto)}<span style={{ fontSize: 12, fontWeight: 400, opacity: 0.7 }}> / 10</span></div>
    <div style={{ fontSize: 12, opacity: 0.8 }}>Tahrirchi: {editor == null ? 'baholanmagan' : `${num(editor)} / 10`}</div>
  </div>
)

const CriteriaTable = ({ title, items }: { title: string; items: Criterion[] }) => (
  <div style={{ marginTop: 8 }}>
    <strong style={{ fontSize: 13 }}>{title}</strong>
    <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 4, fontSize: 13 }}>
      <tbody>
        {items.map((c) => (
          <tr key={c.key} style={{ borderTop: '1px solid var(--theme-elevation-100, #eee)', verticalAlign: 'top' }}>
            <td style={{ padding: '4px 6px 4px 0' }}>
              {c.label}
              {c.tasks.length ? (
                <ul style={{ margin: '2px 0 0', paddingLeft: 18, opacity: 0.9 }}>
                  {c.tasks.map((t, n) => (
                    <li key={n}>{t}</li>
                  ))}
                </ul>
              ) : null}
            </td>
            <td style={{ padding: '4px 0', whiteSpace: 'nowrap', textAlign: 'right', fontWeight: 600, color: c.points < c.max ? STATUS.review.color : STATUS.ready.color }}>
              {num(c.points)} / {num(c.max)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

/** Til bo‘yicha SEO va GEO bali (avtomatik va tahrirchi), mezonlar va tuzatish vazifalari (PLAN.md 12.2 qaror 1). */
const ScorePanel = ({ score, gate }: { score: LocaleScore | undefined; gate: GateState[Locale] | undefined }) => {
  if (!score) return <p style={{ margin: '8px 0 0', opacity: 0.7 }}>SEO/GEO bali: bu tilda hali mazmun yo‘q.</p>
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'stretch' }}>
        <ScoreBox label="SEO (avtomatik)" auto={score.seo} editor={gate?.editorSeo} />
        <ScoreBox label="GEO (avtomatik)" auto={score.geo} editor={gate?.editorGeo} />
        {gate ? (
          <div style={{ alignSelf: 'center' }}>
            <span style={{ background: GATE[gate.result].color, color: '#fff', borderRadius: 999, padding: '2px 10px', fontWeight: 600, fontSize: 12 }}>{GATE[gate.result].label}</span>
            {gate.overridden.length ? <div style={{ fontSize: 12, marginTop: 4 }}>Override: {gate.overridden.map((k) => k.toUpperCase()).join(', ')} (jurnalga yoziladi)</div> : null}
          </div>
        ) : (
          <span style={{ alignSelf: 'center', fontSize: 12, opacity: 0.7 }}>Til “Tayyor” bo‘lganda nashr sharti tekshiriladi.</span>
        )}
      </div>
      <details style={{ marginTop: 8 }} open={!!score.tasks.length && (score.seo < SCORE_MIN || score.geo < SCORE_MIN)}>
        <summary style={{ cursor: 'pointer', fontSize: 13 }}>
          Mezonlar va tuzatish vazifalari ({score.tasks.length})
        </summary>
        <CriteriaTable title="SEO" items={score.criteria.seo} />
        <CriteriaTable title="GEO" items={score.criteria.geo} />
      </details>
    </div>
  )
}

type ScheduleFailure = { reason?: string; createdAt: string }

/** Oxirgi bajarilmagan rejalashtirilgan nashr (audit jurnali; faqat muharrir/admin o‘qiy oladi). */
function useScheduleFailure(id: number | string | undefined, apiRoute: string): ScheduleFailure | null {
  const [failure, setFailure] = useState<ScheduleFailure | null>(null)
  useEffect(() => {
    if (!id) return
    const ctrl = new AbortController()
    const q = `where[article][equals]=${encodeURIComponent(String(id))}&where[action][equals]=schedule_failed&sort=-createdAt&limit=1&depth=0`
    fetch(`${apiRoute}/audit-log?${q}`, { credentials: 'include', signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => setFailure(res?.docs?.[0] ?? null))
      .catch(() => null)
    return () => ctrl.abort()
  }, [id, apiRoute])
  return failure
}

/** "Nashrga tayyorlik" yorlig‘i: server tekshiruvi natijasi har til bo‘yicha (PLAN.md 7.5). */
export const ReadinessField: JSONFieldClientComponent = ({ path }) => {
  const { value } = useField<(Readiness & { checkedAt?: string; scores?: Scores; gate?: GateState }) | null>({ path })
  const workflow = useFormFields(([fields]) => fields.workflow?.value as string | undefined)
  const { id } = useDocumentInfo()
  const { config } = useConfig()
  const failure = useScheduleFailure(id, config.routes.api)

  if (!value || !value.blocking) {
    return <p style={{ opacity: 0.7 }}>Material hali saqlanmagan. Saqlaganingizdan keyin tekshiruv natijasi shu yerda chiqadi.</p>
  }
  const perLocale = localeStatuses(value)
  const publish = publishIssues(value)
  const overall: LocaleStatus['status'] = value.blocking.length ? 'fix' : value.warnings.length ? 'review' : 'ready'
  const showFailure = failure && (!value.checkedAt || new Date(failure.createdAt) >= new Date(value.checkedAt))

  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ border: `1px solid ${STATUS[overall].color}`, borderRadius: 8, padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Badge status={overall} />
          <span>{STATUS[overall].hint}</span>
        </div>
        <p style={{ margin: '10px 0 0' }}>
          Tahririy holat: <strong>{WORKFLOW[workflow ?? 'draft'] ?? workflow}</strong>
          {' · '}Nashr qilinadigan tillar:{' '}
          <strong>{value.publishLocales?.length ? value.publishLocales.map((l) => l.toUpperCase()).join(', ') : 'yo‘q'}</strong>
          {value.checkedAt ? <span style={{ opacity: 0.7 }}> · tekshirildi {fmt(value.checkedAt)} (Samarqand vaqti)</span> : null}
        </p>
        <List title="Nashrni to‘xtatadi" items={publish.blocking} color={STATUS.fix.color} />
        <List title="Nashr sharti" items={publish.warnings} color={STATUS.review.color} />
        {showFailure ? (
          <div style={{ marginTop: 10, padding: 10, borderRadius: 6, background: '#fef3f2', color: STATUS.fix.color }}>
            <strong>Rejalashtirilgan nashr bajarilmadi</strong> ({fmt(failure.createdAt)}). Material nashr qilinmadi.
            {failure.reason ? <div style={{ marginTop: 4 }}>{failure.reason}</div> : null}
          </div>
        ) : null}
      </div>

      <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
        {perLocale.map((s) => (
          <div key={s.locale} style={{ border: '1px solid var(--theme-elevation-150, #ddd)', borderRadius: 8, padding: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <code style={{ fontWeight: 700 }}>{s.locale.toUpperCase()}</code>
              <Badge status={s.status} />
            </div>
            {s.status === 'excluded' ? (
              <p style={{ margin: '6px 0 0', opacity: 0.8 }}>Bu til tayyor emas; istisno sababli URL, hreflang va sitemapga kirmaydi.</p>
            ) : null}
            <List title="To‘suvchi" items={s.blocking} color={STATUS.fix.color} />
            <List title="Ogohlantirish" items={s.warnings} color={STATUS.review.color} />
            <ScorePanel score={value.scores?.[s.locale]} gate={value.gate?.[s.locale]} />
          </div>
        ))}
      </div>
      <p style={{ marginTop: 12, fontSize: 12, opacity: 0.8 }}>
        SEO/GEO — puls. ichki QA rubrikasi (addendum 4.4), qidiruv tizimlarining reytingi emas; faqat admin panelda ko‘rinadi. Nashr sharti: har tilda
        avtomatik SEO va GEO ≥ {SCORE_MIN}, yoki muharrir/admin pastdagi “Tahrirchi bahosi”da ≥ {SCORE_MIN} va izoh (kamida {REVIEW_NOTE_MIN} belgi) beradi.
        To‘suvchilar (masalan, noindex, tarjima yo‘q, jiddiy faktik xato) balldan qat’i nazar nashrni to‘xtatadi.
      </p>
    </div>
  )
}
