import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { METRIC_LABELS, METRICS } from '../../../lib/analytics/metrics'
import { API_PLATFORMS, BENCH_LOCALES, PLATFORM_LABELS, PLATFORMS, RUN_SOURCE_LABELS, TEST_GROUP_LABELS, TEST_GROUPS } from '../../../lib/geo/benchmark'
import { filterQuery, fmtRatio, hasBenchFilters, parseFilters, SCORE_BUCKETS, type GeoFilters, type Ratio } from '../../../lib/geo/kpi'
import { loadGeoReport, type GeoReport } from '../../../lib/geo/load'
import { canSeeQa } from '../../../lib/qa/report'
import { css, fmtDate, Pill, Section, Table } from '../qa/ui'
import { GEO_TITLE, GEO_VIEW_URL } from './constants'

/**
 * Admin “GEO Analytics” (PLAN.md 12.3 PR 12, GEO-05; addendum 8; AC-10, AC-11). Faqat muharrir va admin: rol serverda
 * tekshiriladi, ma’lumot faqat ruxsatdan keyin o‘qiladi. Demo raqamlar yo‘q: maxraj 0 bo‘lsa “N/A”, manba yo‘q bo‘lsa
 * “Ma’lumot yo‘q” / “Ulanmagan” / “O‘lchanmagan”.
 */
export async function GeoView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const user = req.user
  if (!user) redirect(`/admin/login?redirect=${encodeURIComponent(GEO_VIEW_URL)}`)
  const allowed = canSeeQa(user)
  const filters = parseFilters(searchParams as Record<string, string | string[] | undefined>)
  const report = allowed ? await loadGeoReport(req.payload, req, filters) : null

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user ?? undefined}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <style>{css + geoCss}</style>
        <div className="qa-view">
          <h1>{GEO_TITLE}</h1>
          {report ? <GeoBody r={report} /> : (
            <div className="qa-empty" role="alert">Ruxsat yo‘q: bu sahifa faqat muharrir va admin uchun.</div>
          )}
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}

const geoCss = `
.geo-filters { display: flex; flex-wrap: wrap; gap: 10px 14px; align-items: flex-end; margin: 16px 0 8px; padding: 12px; border: 1px solid var(--theme-elevation-150); border-radius: 6px; }
.geo-filters label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--theme-elevation-600); }
.geo-filters input, .geo-filters select { font-size: 13px; padding: 5px 8px; border: 1px solid var(--theme-elevation-200); border-radius: 4px; background: var(--theme-input-bg, var(--theme-elevation-0)); color: var(--theme-text); min-width: 120px; }
.geo-filters button { font-size: 13px; padding: 6px 14px; border-radius: 4px; border: 0; background: var(--theme-elevation-800); color: var(--theme-elevation-0); cursor: pointer; }
.geo-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px; margin: 16px 0 8px; }
.geo-tile { padding: 12px 14px; border: 1px solid var(--theme-elevation-150); border-radius: 6px; background: var(--theme-elevation-0); }
.geo-tile strong { display: block; font-size: 26px; line-height: 1.15; }
.geo-tile .geo-name { font-size: 13px; font-weight: 600; }
.geo-tile .qa-muted { font-size: 12px; }
.geo-exports a { display: inline-block; margin: 6px 10px 0 0; font-size: 13px; padding: 5px 10px; border: 1px solid var(--theme-elevation-200); border-radius: 4px; color: var(--theme-text); text-decoration: none; }
`

const LOC = (l: string) => l.toUpperCase()
const pct = (r: Ratio) => fmtRatio(r)
const frac = (r: Ratio) => `${r.numerator} / ${r.denominator}`
const NO_DATA = 'Ma’lumot yo‘q'
const NOT_CONNECTED = 'Ulanmagan'

function Tile({ name, value, sub, note }: { name: string; value: string; sub?: string; note?: string }) {
  return (
    <div className="geo-tile">
      <div className="geo-name">{name}</div>
      <strong>{value}</strong>
      {sub && <div className="qa-muted">{sub}</div>}
      {note && <div className="qa-muted">{note}</div>}
    </div>
  )
}

function Filters({ f, r }: { f: GeoFilters; r: GeoReport }) {
  return (
    <form className="geo-filters" method="get" action={GEO_VIEW_URL}>
      <label>
        Davr boshi
        <input type="date" name="from" defaultValue={f.from} />
      </label>
      <label>
        Davr oxiri
        <input type="date" name="to" defaultValue={f.to} />
      </label>
      <label>
        Til
        <select name="lang" defaultValue={f.lang}>
          <option value="">Hammasi</option>
          {BENCH_LOCALES.map((l) => (
            <option key={l} value={l}>{LOC(l)}</option>
          ))}
        </select>
      </label>
      <label>
        Platforma
        <select name="platform" defaultValue={f.platform}>
          <option value="">Hammasi</option>
          {PLATFORMS.map((p) => (
            <option key={p} value={p}>{PLATFORM_LABELS[p]}</option>
          ))}
        </select>
      </label>
      <label>
        Tashkilot (slug)
        <input type="text" name="entity" defaultValue={f.entity} list="geo-orgs" placeholder="masalan: kapitalbank" />
        <datalist id="geo-orgs">
          {r.options.orgSlugs.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </label>
      <label>
        Mavzu (UZ slug)
        <input type="text" name="topic" defaultValue={f.topic} list="geo-topics" />
        <datalist id="geo-topics">
          {r.options.topicSlugs.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </label>
      <label>
        URL (qism)
        <input type="text" name="url" defaultValue={f.url} placeholder="/uz/banklar/…" />
      </label>
      <label>
        Guruh
        <select name="group" defaultValue={f.group}>
          <option value="">Hammasi</option>
          {TEST_GROUPS.map((g) => (
            <option key={g} value={g}>{TEST_GROUP_LABELS[g]}</option>
          ))}
        </select>
      </label>
      <button type="submit">Qo‘llash</button>
      <a href={GEO_VIEW_URL} className="qa-muted">Tozalash</a>
    </form>
  )
}

function GeoBody({ r }: { r: GeoReport }) {
  const f = r.filters
  const k = r.kpi
  const benchEmpty = r.bench.total === 0
  const qs = filterQuery(f)
  const crawl = k.crawl
  return (
    <>
      <div className="qa-muted">
        Hisoblangan: {fmtDate(r.generatedAt)} · davr: {f.from} — {f.to} (Toshkent vaqti) · benchmark javoblari: tanlangan {r.bench.rows.length} / jami {r.bench.total}.
        {' '}Demo raqamlar yo‘q: maxraj 0 bo‘lsa “N/A”.
      </div>
      {r.truncated.length > 0 && <div className="qa-empty">So‘rov chegarasiga yetildi, natija to‘liq bo‘lmasligi mumkin: {r.truncated.join(', ')}.</div>}
      <Filters f={f} r={r} />
      <div className="qa-muted">
        Til, tashkilot, mavzu, URL va guruh filtrlari benchmark javoblariga qo‘llanadi; sayt hisoblagichlariga — davr, til (bor bo‘lsa) va platforma (faqat AI kirishlar manbasi).
        {hasBenchFilters(f) ? ' Filtr qo‘llangan.' : ''}
      </div>

      <Section id="kpi" title="1. Asosiy ko‘rsatkichlar" hint="Har bir nisbat ostida surat / maxraj. Citation (AI javobidagi havola), referral (AI’dan kelgan tashrif) va crawler so‘rovi alohida o‘lchanadi.">
        <div className="geo-tiles">
          <Tile name="AI Citation Rate" value={pct(k.citationRate)} sub={`${frac(k.citationRate)} yaroqli javob`} note={benchEmpty ? 'Benchmark: ma’lumot yo‘q' : 'Puls URL’iga havola bergan javoblar'} />
          <Tile name="Brand Mention Rate" value={pct(k.brandRate)} sub={`${frac(k.brandRate)} yaroqli javob`} note={benchEmpty ? 'Benchmark: ma’lumot yo‘q' : 'Javobda “Puls” eslatilgan'} />
          <Tile name="Citation Share" value={pct(k.share)} sub={`${frac(k.share)} havola`} note="Puls havolalari / barcha havolalar" />
          <Tile name="Citation Accuracy" value={pct(k.accuracy)} sub={`${frac(k.accuracy)} tekshirilgan Puls havolasi`} note="To‘g‘ri URL va dalil mos" />
          <Tile
            name="AI Crawl Requests (tasdiqlangan)"
            value={crawl ? String(crawl.verified.total) : NO_DATA}
            sub={crawl ? `Tasdiqlanmagan (faqat User-Agent): ${crawl.unverified.total}` : 'Crawler log importi yo‘q'}
            note={crawl && crawl.verified.total + crawl.unverified.total === 0 ? 'Tanlangan davrda log yozuvi yo‘q' : undefined}
          />
          <Tile name="Markdown Fetch Rate" value={pct(k.markdown)} sub={`${frac(k.markdown)} so‘rov (200 + 304)`} note={r.sources.markdownApiSince ? undefined : 'Markdown hisoblagichi: ma’lumot yo‘q'} />
          <Tile
            name="AI Referral Sessions"
            value={k.aiReferrals == null ? NO_DATA : String(k.aiReferrals)}
            sub="Kirish kanali = ai"
            note="Referrer’siz kelgan AI trafigini aniqlab bo‘lmaydi"
          />
          <Tile
            name="Content Freshness (mediana)"
            value={r.freshness.median == null ? 'N/A' : `${r.freshness.median} kun`}
            sub={`Kuzatilgan ${r.freshness.observed.length} · noma’lum ${r.freshness.censored.length}`}
            note="Nashr → birinchi Puls havolasi"
          />
          <Tile
            name="SEO/GEO QA pass rate"
            value={pct(passRateAll(r))}
            sub={`${frac(passRateAll(r))} nashr urinishi`}
            note="seo-geo-audits, davr ichida"
          />
        </div>
      </Section>

      <Section id="sources" title="2. Ma’lumot manbalari" hint="Qaysi manba ulangan va qachondan beri. Ulanmagan manba uchun raqam ko‘rsatilmaydi.">
        <Table
          empty=""
          head={['Manba', 'Holat', 'Izoh']}
          rows={[
            ['Sayt hodisalari (birinchi tomon hisoblagichlari)', r.sources.siteEventsSince ? <Pill key="s" tone="ok">Ulangan</Pill> : <Pill key="s" tone="ok">Ulangan · {NO_DATA}</Pill>, r.sources.siteEventsSince ? `Birinchi yozuv: ${r.sources.siteEventsSince}` : 'Hali hisoblagich yozuvi yo‘q'],
            ['Crawler loglari (Caddy JSON import)', r.sources.crawlLastImport ? <Pill key="s" tone="ok">Import qilingan</Pill> : <Pill key="s" tone="off">{NO_DATA}</Pill>, r.sources.crawlLastImport ? `Oxirgi import: ${fmtDate(r.sources.crawlLastImport)} · jami ${r.sources.crawlImports} ta fayl` : 'Log hali import qilinmagan'],
            ['Markdown / API hisoblagichlari', r.sources.markdownApiSince ? <Pill key="s" tone="ok">Ulangan</Pill> : <Pill key="s" tone="ok">Ulangan · {NO_DATA}</Pill>, r.sources.markdownApiSince ? `Birinchi yozuv: ${r.sources.markdownApiSince}` : 'Hali so‘rov qayd etilmagan'],
            [
              'Benchmark (qo‘lda / CSV)',
              r.sources.runs ? <Pill key="s" tone="ok">{r.sources.runs} ta o‘tkazish</Pill> : <Pill key="s" tone="off">{NO_DATA}</Pill>,
              r.sources.runs
                ? `${r.sources.responses} ta javob · manba: ${Object.entries(r.sources.runSources).map(([s, n]) => `${RUN_SOURCE_LABELS[s as keyof typeof RUN_SOURCE_LABELS] ?? s} ${n}`).join(', ')}. Iste’molchi UI natijasi API natijasi bilan bir xil emas.`
                : 'Hali o‘tkazish yo‘q',
            ],
            ...API_PLATFORMS.map((p) => [`${PLATFORM_LABELS[p]} API`, <Pill key="s" tone="off">{NOT_CONNECTED}</Pill>, 'Byudjet va kalitlar bo‘yicha qaror yo‘q; avtomatik runner qurilmagan']),
            ['Google Search Console', <Pill key="s" tone="off">{NOT_CONNECTED}</Pill>, 'O‘lchanmagan'],
            ['Bing Webmaster Tools', <Pill key="s" tone="off">{NOT_CONNECTED}</Pill>, 'O‘lchanmagan'],
            ['Yandex Webmaster', <Pill key="s" tone="off">{NOT_CONNECTED}</Pill>, 'O‘lchanmagan'],
          ]}
        />
      </Section>

      <Section id="registry" title="3. Benchmark registri" hint="Maqsad: har tilda 100 ta tasdiqlangan prompt (jami 300). 300 ta tasdiqlanmaguncha registr to‘liq emas; qolganlari — qoralama navbati.">
        <p>
          {r.registry.complete ? <Pill tone="ok">To‘liq</Pill> : <Pill tone="warn">To‘liq emas</Pill>}{' '}
          <strong>{r.registry.approved} / {r.registry.target}</strong> tasdiqlangan · qoralama navbati: {r.registry.draft} · ishlatilmaydi: {r.registry.retired} ·{' '}
          <a href="/admin/collections/benchmark-prompts">Promptlar →</a>
        </p>
        <Table
          empty=""
          head={['Til', 'Tasdiqlangan', 'Maqsad', 'Qoralama', 'Ishlatilmaydi']}
          rows={r.registry.perLocale.map((x) => [LOC(x.locale), `${x.approved} / ${x.target}`, x.target, x.draft, x.retired])}
        />
      </Section>

      <Section id="review" title="4. Havolalarni tekshirish navbati" count={r.queue.length} hint="Hali baholanmagan Puls havolalari (tanlangan filtrlar bo‘yicha). Javobni ochib “Tekshiruv” ustunini to‘g‘ri / noto‘g‘ri qiling.">
        <Table
          empty={benchEmpty ? 'Benchmark javoblari yo‘q.' : 'Tekshirilmagan Puls havolasi yo‘q.'}
          head={['Prompt', 'Platforma', 'Havola', 'O‘rni', 'Javob vaqti', '']}
          rows={r.queue.map((q) => [
            q.promptId,
            PLATFORM_LABELS[q.platform as keyof typeof PLATFORM_LABELS] ?? q.platform,
            <code key="u" style={{ wordBreak: 'break-all' }}>{q.url}</code>,
            q.position ?? '—',
            fmtDate(q.at),
            <a key="e" href={`/admin/collections/benchmark-responses/${q.responseId}`}>Tekshirish →</a>,
          ])}
        />
      </Section>

      <Section id="trends" title="5. Kunlik dinamika" hint="Faqat yozuvi bor kunlar (yangisi yuqorida). CTA bosishlari — obunachilar soni emas (Telegram’ga o‘tish obunani anglatmaydi).">
        <Table
          empty={r.sources.siteEventsSince || r.sources.crawlLastImport ? 'Tanlangan davrda yozuv yo‘q.' : `${NO_DATA}.`}
          head={['Kun', 'AI kirishlar', 'Markdown so‘rovlari', 'Markdown 200+304', 'Tasdiqlangan crawl', 'CTA ko‘rindi', 'CTA bosildi', 'CTR']}
          rows={r.trends.map((d) => [d.day, d.aiLanding, d.markdown, d.markdownOk, d.verifiedCrawls, d.ctaViews, d.ctaClicks, pct(d.ctr)])}
        />
        <h3 style={{ marginTop: 24, fontSize: 16 }}>CTA joylashuvlari (Telegram va boshqalar)</h3>
        <Table
          empty={`CTA hisoblagichida ${NO_DATA.toLowerCase()}.`}
          head={['Joylashuv', 'Ko‘rindi', 'Bosildi', 'CTR']}
          rows={r.cta.rows.length ? [...r.cta.rows, r.cta.total].map((c) => [c.placement, c.views, c.clicks, `${pct(c.ctr)} (${frac(c.ctr)})`]) : []}
        />
      </Section>

      <Section id="crawlers" title="6. Crawlerlar" hint="Tasdiqlangan — IP/rDNS bo‘yicha tekshirilgan botlar. Tasdiqlanmagan — faqat User-Agent bo‘yicha, haqiqiyligi tekshirilmagan.">
        {!crawl ? (
          <div className="qa-empty">{NO_DATA}: crawler logi hali import qilinmagan.</div>
        ) : (
          <>
            <h3 style={{ fontSize: 16 }}>Tasdiqlangan · {crawl.verified.total}</h3>
            <Table empty={crawl.verified.total + crawl.unverified.total === 0 ? 'Tanlangan davrda crawl log yozuvi yo‘q.' : 'Tasdiqlangan bot so‘rovi yo‘q.'} head={['Bot', 'So‘rovlar']} rows={crawl.verified.byBot.map(([b, n]) => [b, n])} />
            {crawl.verified.total > 0 && (
              <>
                <Table empty="" head={['Yo‘l guruhi', 'So‘rovlar']} rows={crawl.verified.byPath.map(([b, n]) => [b, n])} />
                <Table empty="" head={['Holat', 'So‘rovlar']} rows={crawl.verified.byStatus.map(([b, n]) => [b, n])} />
              </>
            )}
            <h3 style={{ marginTop: 24, fontSize: 16 }}>Tasdiqlanmagan (faqat User-Agent, tekshirilmagan) · {crawl.unverified.total}</h3>
            <Table empty="Yo‘q." head={['Bot (User-Agent bo‘yicha)', 'So‘rovlar']} rows={crawl.unverified.byBot.map(([b, n]) => [b, n])} />
          </>
        )}
      </Section>

      <Section id="freshness" title="7. Content Freshness" hint="Maqola nashri → shu URL benchmarkda birinchi marta Puls havolasi sifatida kuzatilgan vaqt. Hech qachon havola berilmagan maqolalar “noma’lum” (censored) — tashlab yuborilmaydi.">
        <h3 style={{ fontSize: 16 }}>Kuzatilgan · {r.freshness.observed.length}</h3>
        <Table
          empty={benchEmpty ? 'Benchmark javoblari yo‘q.' : 'Hali hech bir maqola havolasi kuzatilmagan.'}
          head={['Maqola', 'URL', 'Nashr', 'Birinchi havola', 'Kun']}
          rows={r.freshness.observed.map((o) => [o.title ?? '—', <code key="u">{o.url}</code>, fmtDate(o.publishedAt), fmtDate(o.firstCitedAt), o.days])}
        />
        <h3 style={{ marginTop: 24, fontSize: 16 }}>Noma’lum (hali havola yo‘q) · {r.freshness.censored.length}</h3>
        <Table empty="Yo‘q." head={['Maqola', 'URL', 'Nashr']} rows={r.freshness.censored.map((c) => [c.title ?? '—', <code key="u">{c.url}</code>, fmtDate(c.publishedAt)])} />
      </Section>

      <Section id="qa" title="8. GEO/SEO QA" hint="seo-geo-audits: har material va til bo‘yicha eng so‘nggi avtomatik ball taqsimoti; davr ichidagi nashr urinishlari va pass rate (o‘tdi / urinishlar).">
        <Table
          empty=""
          head={['Til', 'Urinishlar', 'O‘tdi', 'Override', 'Bloklandi', 'Pass rate', 'Materiallar', 'Hozir bloklangan', ...SCORE_BUCKETS.map((b) => `SEO ${b}`), ...SCORE_BUCKETS.map((b) => `GEO ${b}`)]}
          rows={r.qa.map((q) => [
            LOC(q.locale),
            q.attempts,
            q.pass,
            q.override,
            q.blocked,
            `${pct(q.passRate)} (${frac(q.passRate)})`,
            q.latest || NO_DATA,
            q.latestBlocked,
            ...SCORE_BUCKETS.map((b) => q.seo[b]),
            ...SCORE_BUCKETS.map((b) => q.geo[b]),
          ])}
        />
      </Section>

      <Section id="export" title="9. Eksport (CSV)" hint="UTF-8 (BOM bilan, Excel uchun), ISO sanalar. Joriy filtrlar qo‘llanadi.">
        <div className="geo-exports">
          <a href={`/api/benchmark-responses/export/?${qs}`}>Benchmark javoblari (CSV)</a>
          <a href={`/api/analytics-daily/export/?${filterQuery(f, ['from', 'to'])}`}>Barcha kunlik hisoblagichlar (CSV)</a>
          {METRICS.map((m) => (
            <a key={m} href={`/api/analytics-daily/export/?${filterQuery(f, ['from', 'to'])}&metric=${m}`}>{METRIC_LABELS[m]}</a>
          ))}
        </div>
      </Section>
    </>
  )
}

function passRateAll(r: GeoReport): Ratio {
  const n = r.qa.reduce((s, q) => s + q.pass, 0)
  const d = r.qa.reduce((s, q) => s + q.attempts, 0)
  return { value: d ? n / d : null, numerator: n, denominator: d }
}

