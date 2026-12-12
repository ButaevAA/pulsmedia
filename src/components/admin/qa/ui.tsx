import type { ReactNode } from 'react'

import type { ArticleRef } from '../../../lib/qa/common'

/** SEO/GEO QA jadvallari uchun kichik umumiy elementlar (server komponentlar, Payload admin mavzusi o‘zgaruvchilari bilan). */
export const MAX_ROWS = 200

export const css = `
.qa-view { padding-bottom: 48px; }
.qa-view h1 { margin: 24px 0 4px; }
.qa-view h2 { margin: 40px 0 6px; font-size: 20px; }
.qa-muted { color: var(--theme-elevation-500); font-size: 13px; }
.qa-summary { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; margin: 20px 0 8px; }
.qa-summary a { display: block; padding: 12px 14px; border: 1px solid var(--theme-elevation-150); border-radius: 6px; text-decoration: none; color: var(--theme-text); background: var(--theme-elevation-0); }
.qa-summary a:hover { border-color: var(--theme-elevation-400); }
.qa-summary strong { display: block; font-size: 26px; line-height: 1.1; }
.qa-summary span { font-size: 13px; color: var(--theme-elevation-600); }
.qa-table-wrap { overflow-x: auto; border: 1px solid var(--theme-elevation-150); border-radius: 6px; margin-top: 10px; }
.qa-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.qa-table th, .qa-table td { text-align: left; vertical-align: top; padding: 8px 10px; border-bottom: 1px solid var(--theme-elevation-100); }
.qa-table th { background: var(--theme-elevation-50); font-weight: 600; white-space: nowrap; }
.qa-table tr:last-child td { border-bottom: 0; }
.qa-table ul { margin: 0; padding-left: 16px; }
.qa-table a { color: var(--theme-text); }
.qa-pill { display: inline-block; border-radius: 999px; padding: 1px 8px; font-size: 12px; font-weight: 600; white-space: nowrap; color: #fff; }
.qa-ok { background: #1f7a4d; } .qa-warn { background: #a86a00; } .qa-bad { background: #b42318; } .qa-off { background: #667085; }
.qa-empty { padding: 14px; border: 1px dashed var(--theme-elevation-200); border-radius: 6px; margin-top: 10px; color: var(--theme-elevation-600); }
.qa-links a + a { margin-left: 8px; }
.qa-kv { display: grid; grid-template-columns: minmax(220px, max-content) 1fr; gap: 6px 16px; margin-top: 10px; font-size: 14px; }
`

export const Pill = ({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'off'; children: ReactNode }) => <span className={`qa-pill qa-${tone}`}>{children}</span>

export function Section({ id, title, hint, count, children }: { id: string; title: string; hint: string; count?: number; children: ReactNode }) {
  return (
    <section id={id}>
      <h2>
        {title}
        {count != null && <span className="qa-muted"> · {count}</span>}
      </h2>
      <div className="qa-muted">{hint}</div>
      {children}
    </section>
  )
}

export function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  if (!rows.length) return <div className="qa-empty">{empty}</div>
  const shown = rows.slice(0, MAX_ROWS)
  return (
    <>
      <div className="qa-table-wrap">
        <table className="qa-table">
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > shown.length && <div className="qa-muted">Birinchi {MAX_ROWS} ta qator ko‘rsatildi (jami {rows.length}).</div>}
    </>
  )
}

/** Material nomi (admin tahrir sahifasiga) va public manzillari. */
export function ArticleCell({ a }: { a: ArticleRef }) {
  return (
    <>
      <a href={a.adminUrl}>{a.title}</a>
      <div className="qa-muted">#{a.id}</div>
    </>
  )
}

export function PublicLinks({ urls }: { urls: { locale: string; url: string }[] }) {
  if (!urls.length) return <span className="qa-muted">—</span>
  return (
    <span className="qa-links">
      {urls.map((u) => (
        <a key={u.locale} href={u.url} target="_blank" rel="noopener noreferrer">
          {u.locale.toUpperCase()} ↗
        </a>
      ))}
    </span>
  )
}

const TZ = 'Asia/Samarkand'
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(d)
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? ''
  return `${get('day')}.${get('month')}.${get('year')}`
}

export const score = (n: number | null | undefined) => (n == null ? '—' : String(n))
