/**
 * V26 chartSVG() ning aynan porti (p11 dan keyingi yakuniy ko‘rinish: “sun’iy namuna” yozuvlarisiz).
 * Server tomonda SVG matni sifatida yasaladi; raqamlar va atributlar V26 bilan bir xil chiqishi kerak.
 */
export type ChartSeries = { name: string; color: string; values: number[] }
export type ChartData = { name: string; unit: string; years: string[] }

const esc = (x: unknown) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

/** V26 jadval va o‘q raqami formati: toLocaleString('en-US'). */
export const chartNumber = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('en-US') : '—')

const known = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

/** Ma’lum qiymatlar ketma-ketligi bo‘laklari (noma’lum qiymat chiziqni uzadi, taxmin bilan to‘ldirilmaydi). */
function segments(years: string[], at: (yr: string) => number | null | undefined): number[][] {
  const out: number[][] = []
  let cur: number[] = []
  years.forEach((yr, i) => {
    if (known(at(yr))) cur.push(i)
    else if (cur.length) (out.push(cur), (cur = []))
  })
  if (cur.length) out.push(cur)
  return out
}

/** <svg> ichki qismi (title, fon, o‘qlar, chiziqlar, nuqtalar, yillar). */
export function chartInner(d: ChartData, series: ChartSeries[], years: string[]): string {
  if (!series.length || !years.length) return ''
  const at = (s: ChartSeries, yr: string) => s.values[d.years.indexOf(yr)]
  const values = series.flatMap((s) => years.map((yr) => at(s, yr))).filter(known)
  const max = Math.ceil((Math.max(...values) * 1.12) / 4) * 4 || 4
  const x = (i: number) => 80 + (i * 570) / Math.max(1, years.length - 1)
  const y = (v: number) => 255 - (v / max) * 215
  return (
    '<title>' +
    esc(d.name) +
    '</title><rect width="720" height="320" fill="#fff"></rect><text x="80" y="21" font-family="Arial" font-size="14" fill="#4E6D78">' +
    esc(d.unit) +
    '</text>' +
    Array.from({ length: 5 }, (_, i) => (max * i) / 4)
      .map(
        (v) =>
          '<line x1="80" x2="650" y1="' +
          y(v) +
          '" y2="' +
          y(v) +
          '" stroke="#e2e7ea"></line><text x="68" y="' +
          (y(v) + 5) +
          '" text-anchor="end" font-family="Arial" font-size="14" fill="#666">' +
          Number(v.toFixed(1)).toLocaleString('en-US') +
          '</text>',
      )
      .join('') +
    series
      .map(
        (s) =>
          segments(years, (yr) => at(s, yr))
            .map(
              (seg) =>
                '<polyline points="' +
                seg.map((i) => x(i) + ',' + y(at(s, years[i]!))).join(' ') +
                '" fill="none" stroke="' +
                esc(s.color) +
                '" stroke-width="3"></polyline>',
            )
            .join('') +
          years
            .map((yr, i) =>
              !known(at(s, yr)) ? '' :
                '<circle cx="' +
                x(i) +
                '" cy="' +
                y(at(s, yr)) +
                '" r="4" fill="' +
                esc(s.color) +
                '"><title>' +
                esc(s.name + ': ' + at(s, yr) + ' ' + d.unit) +
                '</title></circle>',
            )
            .join(''),
      )
      .join('') +
    years.map((yr, i) => '<text x="' + x(i) + '" y="289" text-anchor="middle" font-family="Arial" font-size="14" fill="#555">' + esc(yr) + '</text>').join('')
  )
}

export const chartLabel = (d: ChartData) => d.name + ' · ' + d.unit
