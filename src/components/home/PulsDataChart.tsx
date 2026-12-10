import { DataChart } from '@/components/data/DataChart'
import { getDataset } from '@/lib/datasets'
import type { Locale } from '@/lib/i18n'

/** Bosh sahifadagi to‘plam (V26 miniChart: D.datasets["bank-index"]). */
export const HOME_DATASET = 'bank-index'

/** Bosh sahifadagi Puls Data paneli grafigi: CMS’dagi “bank-index” to‘plamidan (V26 chartSVG). */
export async function PulsDataChart({ locale }: { locale: Locale }) {
  const ds = await getDataset(locale, HOME_DATASET)
  if (!ds) return null
  return <DataChart data={ds} series={ds.series} years={ds.years} />
}
