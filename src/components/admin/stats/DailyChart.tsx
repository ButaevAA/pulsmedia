import { fmtDay, fmtInt, NO_DATA, type DayPoint } from '../../../lib/stats/core'

/**
 * Kunlik ko‘rishlar ustunli grafigi: server SVG, kutubxonasiz. Har ustunda `<title>` (sichqoncha ostida kun va son),
 * butun grafikda role="img" + aria-label (umumiy xulosa) va jadval ko‘rinishi (<details>).
 */
const W = 960
const H = 220
const PAD = { top: 14, right: 8, bottom: 26, left: 48 }

/** 1–2–5 qadamli “chiroyli” yuqori chegara. */
export function niceMax(v: number): number {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p
  return 10 * p
}

const short = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}`

export function DailyChart({ points, label, unit = 'ko‘rish' }: { points: DayPoint[]; label: string; unit?: string }) {
  if (!points.length) return <div className="qa-empty">{NO_DATA}: tanlangan davrda bu metrika hali yig‘ilmagan.</div>
  const total = points.reduce((s, p) => s + p.n, 0)
  const max = Math.max(...points.map((p) => p.n))
  const top = niceMax(max)
  const pw = W - PAD.left - PAD.right
  const ph = H - PAD.top - PAD.bottom
  const band = pw / points.length
  const gap = band > 6 ? 2 : band > 3 ? 1 : 0
  const bw = Math.max(1, band - gap)
  const r = Math.min(4, bw / 2)
  const y = (n: number) => PAD.top + ph - (n / top) * ph
  const ticks = [0, top / 2, top]
  const xLabels = points.length > 2 ? [0, Math.floor((points.length - 1) / 2), points.length - 1] : points.map((_, i) => i)
  const peak = points.find((p) => p.n === max)!
  const summary = `${label}: ${fmtDay(points[0]!.day)} — ${fmtDay(points[points.length - 1]!.day)}, jami ${fmtInt(total)} ${unit}, eng ko‘p ${fmtInt(max)} (${fmtDay(peak.day)}).`
  return (
    <figure className="st-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary}>
        <title>{summary}</title>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="st-grid" />
            <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" className="st-axis">
              {Number.isInteger(t) ? fmtInt(t) : t.toFixed(1)}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const x = PAD.left + i * band + gap / 2
          const h = PAD.top + ph - y(p.n)
          const tip = `${fmtDay(p.day)}: ${fmtInt(p.n)} ${unit}`
          return (
            <g key={p.day}>
              <title>{tip}</title>
              <rect x={PAD.left + i * band} y={PAD.top} width={band} height={ph} className="st-hit" />
              {p.n > 0 && (
                <path
                  className="st-bar"
                  d={`M${x},${PAD.top + ph} V${PAD.top + ph - h + Math.min(r, h)} Q${x},${PAD.top + ph - h} ${x + Math.min(r, h)},${PAD.top + ph - h} H${x + bw - Math.min(r, h)} Q${x + bw},${PAD.top + ph - h} ${x + bw},${PAD.top + ph - h + Math.min(r, h)} V${PAD.top + ph} Z`}
                />
              )}
            </g>
          )
        })}
        <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + ph} y2={PAD.top + ph} className="st-base" />
        {xLabels.map((i) => (
          <text key={i} x={PAD.left + i * band + band / 2} y={H - 8} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} className="st-axis">
            {short(points[i]!.day)}
          </text>
        ))}
      </svg>
      <figcaption className="qa-muted">{summary}</figcaption>
      <details className="st-details">
        <summary>Jadval ko‘rinishi</summary>
        <div className="qa-table-wrap">
          <table className="qa-table">
            <thead>
              <tr>
                <th>Kun</th>
                <th>{label}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.day}>
                  <td>{fmtDay(p.day)}</td>
                  <td>{fmtInt(p.n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}

export const chartCss = `
.st-chart { margin: 12px 0 0; padding: 12px; border: 1px solid var(--theme-elevation-150); border-radius: 6px; background: var(--theme-elevation-0); }
.st-chart svg { display: block; width: 100%; height: auto; max-height: 260px; }
.st-bar { fill: #257de0; }
html[data-theme="dark"] .st-bar { fill: #338ced; }
.st-hit { fill: transparent; }
.st-hit:hover + .st-bar, g:hover > .st-bar { fill: #1b64be; }
html[data-theme="dark"] g:hover > .st-bar { fill: #6aabf1; }
.st-grid { stroke: var(--theme-elevation-100); stroke-width: 1; }
.st-base { stroke: var(--theme-elevation-300); stroke-width: 1; }
.st-axis { fill: var(--theme-elevation-500); font-size: 11px; }
.st-chart figcaption { margin-top: 6px; }
.st-details { margin-top: 6px; font-size: 13px; }
.st-details summary { cursor: pointer; color: var(--theme-elevation-600); }
`
