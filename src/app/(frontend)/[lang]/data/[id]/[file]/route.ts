import { SITE } from '@/components/cards/StoryCard'
import { getDataDictionary } from '@/lib/dict-data'
import { csvFilename, datasetCsv, getDatasets, LICENSE_URL, selectData } from '@/lib/datasets'
import { isLocale } from '@/lib/i18n'
import { href } from '@/lib/routes'

/**
 * Puls Data CSV fayli: /{til}/data/{slug}/{slug}.csv[?entities=a,b&from=2023&to=2026].
 * CMS’dagi to‘plamdan har so‘rovda yasaladi (V26 exportDataset qatorlari + CC BY 4.0 litsenziyasi).
 */
export async function GET(request: Request, { params }: { params: Promise<{ lang: string; id: string; file: string }> }) {
  const { lang, id, file } = await params
  if (!isLocale(lang) || file !== `${id}.csv`) return new Response('Not found', { status: 404 })
  const all = await getDatasets(lang)
  const ds = all.find((x) => x.slug === id)
  if (!ds) return new Response('Not found', { status: 404 })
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
      'Cache-Control': 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400',
    },
  })
}
