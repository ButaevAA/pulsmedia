import { SITE } from '@/components/cards/StoryCard'
import { getDataDictionary } from '@/lib/dict-data'
import { csvFilename, datasetCsv, getDatasetObservations, getDatasets, LICENSE_URL, selectData, type DataSet } from '@/lib/datasets'
import { isLocale, type Locale } from '@/lib/i18n'
import { href } from '@/lib/routes'

const CACHE = 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400'

/**
 * Puls Data fayllari (CMS’dagi to‘plamdan har so‘rovda yasaladi; faqat ochiq litsenziyali to‘plamlar):
 * - /{til}/data/{slug}/{slug}.csv[?entities=a,b&from=2023&to=2026] — V26 exportDataset qatorlari + CC BY 4.0 litsenziyasi;
 * - /{til}/data/{slug}/{slug}.json — to‘liq to‘plam: metama’lumot, davrlar, kuzatuvlar (manba va joylashuv bilan).
 */
export async function GET(request: Request, { params }: { params: Promise<{ lang: string; id: string; file: string }> }) {
  const { lang, id, file } = await params
  const ext = file === `${id}.csv` ? 'csv' : file === `${id}.json` ? 'json' : null
  if (!isLocale(lang) || !ext) return new Response('Not found', { status: 404 })
  const all = await getDatasets(lang)
  const ds = all.find((x) => x.slug === id)
  if (!ds) return new Response('Not found', { status: 404 })
  if (ext === 'json') return jsonResponse(lang, ds)
  const sp = new URL(request.url).searchParams
  const entities = sp.has('entities') ? sp.getAll('entities').flatMap((v) => v.split(',')).filter(Boolean) : null
  const sel = selectData(ds, all, { entities, from: sp.get('from'), to: sp.get('to') })
  const d = getDataDictionary(lang)
  if (sel.error) return new Response(d.errors[sel.error], { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  const body = datasetCsv(ds, sel, d.csvLabels, SITE + href(lang, 'data', ds.slug))
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${csvFilename(ds, sel)}"`,
      Link: `<${LICENSE_URL}>; rel="license"`,
      'Cache-Control': CACHE,
    },
  })
}

async function jsonResponse(lang: Locale, ds: DataSet) {
  const observations = await getDatasetObservations(ds)
  const body = {
    dataset: {
      slug: ds.slug,
      name: ds.name,
      unit: ds.unit,
      currency: ds.currency,
      periodType: ds.periodType,
      coverage: ds.coverage || null,
      method: ds.method || null,
      limitations: ds.limitations || null,
      license: ds.license ?? 'cc-by-4.0',
      licenseUrl: LICENSE_URL,
      version: ds.version ?? null,
      updatedAt: ds.updatedAt,
      url: SITE + href(lang, 'data', ds.slug),
    },
    periods: ds.years,
    observations,
  }
  return new Response(JSON.stringify(body), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `inline; filename="Puls_Data_${ds.slug}.json"`,
      Link: `<${LICENSE_URL}>; rel="license"`,
      'Cache-Control': CACHE,
    },
  })
}
