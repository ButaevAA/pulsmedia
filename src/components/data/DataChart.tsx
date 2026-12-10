import { chartInner, chartLabel, type ChartData, type ChartSeries } from '@/lib/chart'

/** V26 chartSVG: server tomonda chiziladigan SVG grafik. */
export function DataChart({ data, series, years }: { data: ChartData; series: ChartSeries[]; years: string[] }) {
  const inner = chartInner(data, series, years)
  if (!inner) return null
  return <svg viewBox="0 0 720 320" role="img" aria-label={chartLabel(data)} dangerouslySetInnerHTML={{ __html: inner }} />
}
