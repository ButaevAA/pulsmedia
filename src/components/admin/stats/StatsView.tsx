import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import type { ReactNode } from 'react'

import { adminArticleUrl } from '../../../lib/qa/common'
import { canSeeQa } from '../../../lib/qa/report'
import {
  channelTotal,
  fmtDay,
  fmtInt,
  fmtRatio,
  hasData,
  isArticleId,
  NOT_CONNECTED,
  NO_DATA,
  parseStatsFilters,
  PLACEMENT_LABELS,
  ratio,
  SHARE_LABELS,
  sinceText,
  sourceLabel,
  STATS_LOCALES,
  STATS_METRIC_LABELS,
  STATS_METRICS,
  statsQuery,
  UNIQUE_NOT_MEASURED,
  type Ratio,
  type SinceMap,
  type SortKey,
  type StatsFilters,
  type StatsMetric,
  type StatsRow,
} from '../../../lib/stats/core'
import { loadArticleReport, loadStatsReport, publicUrls, type ArticleReport, type StatsOptions, type StatsReport } from '../../../lib/stats/query'
import { css, fmtDate, MAX_ROWS, Pill, Section, Table } from '../qa/ui'
import { chartCss, DailyChart } from './DailyChart'
import { STATS_CSV_URL, STATS_TITLE, STATS_VIEW_URL, statsArticleUrl } from './constants'

/**
 * Admin “Statistika” (/admin/statistika va maqola sahifasi /admin/statistika/:id). Faqat muharrir va admin: rol
 * serverda tekshiriladi, ma’lumot faqat ruxsatdan keyin o‘qiladi. Soxta raqam yo‘q: yig‘ilmagan metrika —
 * “Ma’lumot yo‘q”, maxraj 0 — “N/A”, ulanmagan manba — “Ulanmagan”.
 */
export async function StatsView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const user = req.user
  const segments = ((params as { segments?: string[] } | undefined)?.segments ?? []).map(String)
  // segments: ['statistika'] yoki ['statistika', ':id']
  const extra = segments.slice(1)
  if (!user) redirect(`/admin/login?redirect=${encodeURIComponent(extra.length ? statsArticleUrl(extra.join('/')) : STATS_VIEW_URL)}`)
  const allowed = canSeeQa(user)
  const sp = (searchParams ?? {}) as Record<string, string | string[] | undefined>
  const f = parseStatsFilters(sp)
  const articleParam = extra.length ? extra.join('/') : typeof sp.article === 'string' ? sp.article : null

  let body: ReactNode
  if (!allowed) body = <div className="qa-empty" role="alert">Ruxsat yo‘q: bu sahifa faqat muharrir va admin uchun.</div>
  else if (articleParam != null) {
    const id = articleParam.trim()
    const r = isArticleId(id) ? await loadArticleReport(req.payload, id, f) : null
    body = r ? <ArticleBody r={r} /> : <BadId id={id} />
  } else body = <ListBody r={await loadStatsReport(req.payload, f)} />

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
        <style>{css + statsCss + chartCss}</style>
        <div className="qa-view">
          {articleParam != null && allowed ? null : <h1>{STATS_TITLE}</h1>}
          {body}
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}

const statsCss = `
.st-filters { display: flex; flex-wrap: wrap; gap: 10px 14px; align-items: flex-end; margin: 16px 0 8px; padding: 12px; border: 1px solid var(--theme-elevation-150); border-radius: 6px; }
.st-filters label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--theme-elevation-600); }
.st-filters input, .st-filters select { font-size: 13px; padding: 5px 8px; border: 1px solid var(--theme-elevation-200); border-radius: 4px; background: var(--theme-input-bg, var(--theme-elevation-0)); color: var(--theme-text); min-width: 120px; }
.st-filters button { font-size: 13px; padding: 6px 14px; border-radius: 4px; border: 0; background: var(--theme-elevation-800); color: var(--theme-elevation-0); cursor: pointer; }
.st-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; margin: 16px 0 8px; }
.st-tile { padding: 12px 14px; border: 1px solid var(--theme-elevation-150); border-radius: 6px; background: var(--theme-elevation-0); }
.st-tile strong { display: block; font-size: 26px; line-height: 1.15; font-variant-numeric: tabular-nums; }
.st-tile .st-name { font-size: 13px; font-weight: 600; }
.st-tile .qa-muted { font-size: 12px; }
.st-actions a { display: inline-block; margin: 10px 10px 0 0; font-size: 13px; padding: 5px 10px; border: 1px solid var(--theme-elevation-200); border-radius: 4px; color: var(--theme-text); text-decoration: none; }
.st-table td.num, .st-table th.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.st-table th a { color: var(--theme-text); text-decoration: none; }
.st-table th a:hover { text-decoration: underline; }
.st-table .st-title { font-weight: 600; }
.st-note { margin-top: 32px; padding: 12px 14px; border-left: 3px solid var(--theme-elevation-300); background: var(--theme-elevation-50); font-size: 13px; }
.st-note ul { margin: 4px 0 0; padding-left: 18px; }
.st-crumb { margin-top: 24px; font-size: 13px; }
.st-crumb a { color: var(--theme-text); }
.st-view h1 { margin-top: 6px; }
.st-grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 0 24px; }
`

const LOC = (l: string) => l.toUpperCase()
const LOCALE_NAMES: Record<string, string> = { all: 'Hammasi', uz: 'UZ', ru: 'RU', en: 'EN' }
const frac = (r: Ratio | null) => (r ? `${fmtInt(r.numerator)} / ${fmtInt(r.denominator)}` : '')
/** Metrika yig‘ilmagan bo‘lsa “—” (jadval kataklari). */
const cell = (since: SinceMap, m: StatsMetric, to: string, n: number) => (hasData(since, m, to) ? fmtInt(n) : '—')

function Tile({ name, value, sub, note }: { name: string; value: string; sub?: string; note?: string }) {
  return (
    <div className="st-tile">
      <div className="st-name">{name}</div>
      <strong>{value}</strong>
      {sub && <div className="qa-muted">{sub}</div>}
      {note && <div className="qa-muted">{note}</div>}
    </div>
  )
}

function BadId({ id }: { id: string }) {
  return (
    <>
      <div className="st-crumb">
        <a href={STATS_VIEW_URL}>← {STATS_TITLE}</a>
      </div>
      <h1>{STATS_TITLE}</h1>
      <div className="qa-empty" role="alert">
        Noto‘g‘ri maqola ID: “{id.slice(0, 40)}”. Maqola statistikasi manzili: {STATS_VIEW_URL}/&lt;raqamli ID&gt;.
      </div>
    </>
  )
}

function Filters({ f, options, action, article = false }: { f: StatsFilters; options?: StatsOptions; action: string; article?: boolean }) {
  return (
    <form className="st-filters" method="get" action={action}>
      <label>
        Davr
        <select name="period" defaultValue={f.period}>
          <option value="7">7 kun</option>
          <option value="30">30 kun</option>
          <option value="90">90 kun</option>
          <option value="custom">Ixtiyoriy oraliq</option>
        </select>
      </label>
      <label>
        Boshi (ixtiyoriy oraliq)
        <input type="date" name="from" defaultValue={f.from} />
      </label>
      <label>
        Oxiri (ixtiyoriy oraliq)
        <input type="date" name="to" defaultValue={f.to} />
      </label>
      <label>
        Til
        <select name="locale" defaultValue={f.locale}>
          <option value="all">Hammasi</option>
          {STATS_LOCALES.map((l) => (
            <option key={l} value={l}>{LOC(l)}</option>
          ))}
        </select>
      </label>
      {!article && options && (
        <>
          <label>
            Bo‘lim
            <select name="section" defaultValue={f.section}>
              <option value="">Hammasi</option>
              {options.sections.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
          <label>
            Muallif
            <select name="author" defaultValue={f.author}>
              <option value="">Hammasi</option>
              {options.authors.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </label>
          {!(f.sort === 'views' && f.dir === 'desc') && <input type="hidden" name="sort" value={`${f.dir === 'desc' ? '-' : ''}${f.sort}`} />}
        </>
      )}
      <button type="submit">Qo‘llash</button>
      <a href={action} className="qa-muted">Tozalash</a>
    </form>
  )
}

function Meta({ f, generatedAt }: { f: StatsFilters; generatedAt: string }) {
  return (
    <div className="qa-muted">
      Hisoblangan: {fmtDate(generatedAt)} · davr: {fmtDay(f.from)} — {fmtDay(f.to)} (Toshkent vaqti) · til: {LOCALE_NAMES[f.locale]}
    </div>
  )
}

function SourcesStatus({ since, to }: { since: SinceMap; to: string }) {
  return (
    <Table
      empty=""
      head={['Metrika', 'Holat', 'Izoh']}
      rows={[
        ...STATS_METRICS.map((m) => [
          STATS_METRIC_LABELS[m],
          since[m] ? <Pill key="p" tone="ok">Ulangan</Pill> : <Pill key="p" tone="off">{NO_DATA}</Pill>,
          since[m] ? `${sinceText(since, m)}${hasData(since, m, to) ? '' : ' (tanlangan davrdan keyin)'}` : 'Hali yozuv yo‘q',
        ]),
        ['Noyob o‘quvchilar', <Pill key="p" tone="off">O‘lchanmaydi</Pill>, UNIQUE_NOT_MEASURED],
        ['Google Search Console (ko‘rinish, bosish, pozitsiya)', <Pill key="p" tone="off">{NOT_CONNECTED}</Pill>, 'Integratsiya alohida qaror bilan (4-faza)'],
        ['Telegram post ko‘rishlari', <Pill key="p" tone="off">{NOT_CONNECTED}</Pill>, 'Bot API bermaydi'],
      ]}
    />
  )
}

function Note() {
  return (
    <aside className="st-note" aria-label="Izoh">
      <strong>Izoh</strong>
      <ul>
        <li>Raqamlar quyi chegara: DNT/GPC, bloklovchilar va botlar sanalmaydi.</li>
        <li>Noyob o‘quvchilar: O‘lchanmaydi (cookie/ID yig‘ilmaydi).</li>
        <li>Google Search Console: {NOT_CONNECTED}.</li>
        <li>Telegram post ko‘rishlari: {NOT_CONNECTED}.</li>
        <li>CTA bosish — Telegram kanaliga o‘tish, obuna emas. Referrer’siz kelgan AI trafigi “To‘g‘ridan” ga tushishi mumkin.</li>
      </ul>
    </aside>
  )
}

// ── Ro‘yxat ──

const SORT_COLS: { key: SortKey; label: string; num?: boolean }[] = [
  { key: 'title', label: 'Maqola' },
  { key: 'section', label: 'Bo‘lim' },
  { key: 'date', label: 'Sana' },
  { key: 'uz', label: 'UZ', num: true },
  { key: 'ru', label: 'RU', num: true },
  { key: 'en', label: 'EN', num: true },
  { key: 'views', label: 'Ko‘rishlar', num: true },
  { key: 'read', label: 'O‘qib chiqish', num: true },
  { key: 'cta', label: 'CTA bosish', num: true },
  { key: 'share', label: 'Ulashish', num: true },
  { key: 'source', label: 'Asosiy manba' },
  { key: 'rec', label: 'Tavsiya', num: true },
]

function SortHead({ f, col }: { f: StatsFilters; col: (typeof SORT_COLS)[number] }) {
  const active = f.sort === col.key
  const nextDir = active ? (f.dir === 'desc' ? 'asc' : 'desc') : col.num || col.key === 'date' ? 'desc' : 'asc'
  const arrow = active ? (f.dir === 'desc' ? ' ↓' : ' ↑') : ''
  return (
    <th className={col.num ? 'num' : undefined} aria-sort={active ? (f.dir === 'desc' ? 'descending' : 'ascending') : undefined}>
      <a href={`${STATS_VIEW_URL}?${statsQuery(f, { sort: col.key, dir: nextDir })}`}>
        {col.label}
        {arrow}
      </a>
    </th>
  )
}

function ArticleTable({ r }: { r: StatsReport }) {
  const f = r.filters
  const since = r.since
  const to = f.to
  if (!r.rows.length) return <div className="qa-empty">Filtrga mos maqola yo‘q.</div>
  const shown = r.rows.slice(0, MAX_ROWS)
  return (
    <>
      <div className="qa-table-wrap">
        <table className="qa-table st-table">
          <thead>
            <tr>
              {SORT_COLS.map((c) => (
                <SortHead key={c.key} f={f} col={c} />
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((x: StatsRow) => (
              <tr key={x.id}>
                <td>
                  <a className="st-title" href={`${statsArticleUrl(x.id)}?${statsQuery(f, {}, ['period', 'from', 'to', 'locale'])}`}>{x.title}</a>
                  <div className="qa-muted">
                    #{x.id}
                    {x.authors.length ? ` · ${x.authors.join(', ')}` : ''}
                    {x.found && x.status !== 'published' ? ' · nashr qilinmagan' : ''}
                    {x.found && (
                      <>
                        {' · '}
                        <a href={adminArticleUrl(x.id)}>Tahrirlash</a>
                      </>
                    )}
                  </div>
                </td>
                <td>{x.sectionName || '—'}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(x.publishedAt)}</td>
                <td className="num">{cell(since, 'pageview', to, x.byLocale.uz)}</td>
                <td className="num">{cell(since, 'pageview', to, x.byLocale.ru)}</td>
                <td className="num">{cell(since, 'pageview', to, x.byLocale.en)}</td>
                <td className="num"><strong>{cell(since, 'pageview', to, x.agg.views.total)}</strong></td>
                <td className="num" title={x.read ? frac(x.read) : NO_DATA}>{x.read ? fmtRatio(x.read) : '—'}</td>
                <td className="num" title={x.ctr ? `CTR ${fmtRatio(x.ctr)} (${frac(x.ctr)})` : undefined}>{cell(since, 'article_cta_click', to, x.agg.ctaClicks)}</td>
                <td className="num">{cell(since, 'share_click', to, x.agg.shares)}</td>
                <td>{hasData(since, 'article_landing', to) ? sourceLabel(x.top) : '—'}</td>
                <td className="num">{cell(since, 'rec_click', to, x.agg.rec)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r.rows.length > shown.length && <div className="qa-muted">Birinchi {MAX_ROWS} ta qator ko‘rsatildi (jami {r.rows.length}). To‘liq ro‘yxat — CSV eksportda.</div>}
    </>
  )
}

function ListBody({ r }: { r: StatsReport }) {
  const f = r.filters
  const t = r.totals
  const since = r.since
  const has = (m: StatsMetric) => hasData(since, m, f.to)
  const read = has('read_complete') ? ratio(t.readComplete, t.readBase) : null
  const ctr = has('article_cta_view') ? ratio(t.ctaClicks, t.ctaViews) : null
  // CSV endpoint davrni aniq from/to bilan oladi (period’siz → ixtiyoriy oraliq).
  const csvHref = `${STATS_CSV_URL}?${statsQuery({ ...f, period: 'custom' }, {}, ['from', 'to', 'locale', 'section', 'author', 'sort'])}`
  const filtered = !!(f.section || f.author)
  return (
    <>
      <Meta f={f} generatedAt={r.generatedAt} />
      <Filters f={f} options={r.options} action={STATS_VIEW_URL} />

      <Section id="tiles" title="Asosiy ko‘rsatkichlar" hint={`Tanlangan davr va til bo‘yicha${filtered ? ', bo‘lim/muallif filtriga mos maqolalar' : ', barcha maqola sahifalari'}. Har plitka ostida ma’lumot qachondan beri yig‘ilayotgani.`}>
        <div className="st-tiles">
          <Tile name="Maqola ko‘rishlari" value={has('pageview') ? fmtInt(t.views.total) : NO_DATA} sub={sinceText(since, 'pageview')} />
          <Tile name="O‘qib chiqish" value={fmtRatio(read)} sub={read ? `${frac(read)} (oxirigacha / ko‘rish)` : sinceText(since, 'read_complete')} note={read ? sinceText(since, 'read_complete') : undefined} />
          <Tile name="Telegram CTA bosish" value={has('article_cta_click') ? fmtInt(t.ctaClicks) : NO_DATA} sub={ctr ? `CTR ${fmtRatio(ctr)} (${frac(ctr)})` : undefined} note={sinceText(since, 'article_cta_click')} />
          <Tile name="Ulashishlar" value={has('share_click') ? fmtInt(t.shares) : NO_DATA} note={sinceText(since, 'share_click')} />
          <Tile name="AI’dan kirishlar" value={has('article_landing') ? fmtInt(channelTotal(t.sources, 'ai')) : NO_DATA} sub="ChatGPT, Perplexity, Gemini…" note={sinceText(since, 'article_landing')} />
          <Tile name="Qidiruvdan kirishlar" value={has('article_landing') ? fmtInt(channelTotal(t.sources, 'search')) : NO_DATA} sub="Google, Yandex, Bing…" note={sinceText(since, 'article_landing')} />
          <Tile name="Noyob o‘quvchilar" value="O‘lchanmaydi" sub="cookie/ID yig‘ilmaydi" />
        </div>
      </Section>

      <Section id="daily" title="Kunlik maqola ko‘rishlari" hint="Bo‘sh kunlar 0 bilan — faqat ma’lumot yig‘ila boshlagan kundan keyin.">
        <DailyChart points={r.daily} label="Maqola ko‘rishlari" />
      </Section>

      <Section id="articles" title="Maqolalar" count={r.rows.length} hint="Nashr qilingan maqolalar (davrda ko‘rishi bo‘lmasa ham, 0 bilan) va davrda ma’lumoti bor maqolalar. Ustun nomini bosing — saralash. UZ/RU/EN — til filtridan qat’i nazar; qolgan ustunlar — tanlangan til bo‘yicha. “—” — metrika hali yig‘ilmagan.">
        <div className="st-actions">
          <a href={csvHref}>CSV eksport (joriy filtrlar)</a>
        </div>
        <ArticleTable r={r} />
      </Section>

      <Section id="sources" title="Ma’lumot manbalari" hint="Har metrika qachondan beri yig‘ilmoqda. Ulanmagan manba uchun raqam ko‘rsatilmaydi.">
        <SourcesStatus since={since} to={f.to} />
      </Section>
      <Note />
    </>
  )
}

// ── Maqola sahifasi ──

function ArticleBody({ r }: { r: ArticleReport }) {
  const f = r.filters
  const a = r.agg
  const since = r.since
  const has = (m: StatsMetric) => hasData(since, m, f.to)
  const info = r.info
  const read = has('read_complete') ? ratio(a.readComplete, a.readBase) : null
  const ctr = has('article_cta_view') ? ratio(a.ctaClicks, a.ctaViews) : null
  const urls = publicUrls(info)
  const action = statsArticleUrl(info.id)
  const sources = Object.entries(a.sources).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
  const placements = Object.entries(a.cta).sort((x, y) => y[1].clicks - x[1].clicks || y[1].views - x[1].views || x[0].localeCompare(y[0]))
  const shares = Object.entries(a.shareBy).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
  const mdTotal = ['200', '304', '404'].reduce((s, k) => s + (a.markdown[k] ?? 0), 0)
  return (
    <div className="st-view">
      <div className="st-crumb">
        <a href={`${STATS_VIEW_URL}?${statsQuery(f, {}, ['period', 'from', 'to', 'locale'])}`}>← {STATS_TITLE}</a>
      </div>
      <h1>{info.title}</h1>
      <div className="qa-muted">
        #{info.id}
        {info.sectionName ? ` · ${info.sectionName}` : ''}
        {info.publishedAt ? ` · nashr: ${fmtDate(info.publishedAt)}` : ''}
        {info.authors.length ? ` · ${info.authors.join(', ')}` : ''}
        {info.found && info.status !== 'published' ? ' · nashr qilinmagan' : ''}
        {info.found && (
          <>
            {' · '}
            <a href={adminArticleUrl(info.id)}>Tahrirlash</a>
          </>
        )}
      </div>
      {!info.found && <div className="qa-empty" role="alert">Maqola topilmadi: #{info.id} ID li maqola CMS’da yo‘q (o‘chirilgan bo‘lishi mumkin). Quyida faqat qolgan hisoblagich yozuvlari.</div>}
      <Meta f={f} generatedAt={r.generatedAt} />
      <Filters f={f} action={action} article />

      <div className="st-tiles">
        <Tile name="Ko‘rishlar" value={has('pageview') ? fmtInt(a.views.total) : NO_DATA} sub={sinceText(since, 'pageview')} />
        <Tile name="O‘qib chiqish" value={fmtRatio(read)} sub={read ? frac(read) : sinceText(since, 'read_complete')} />
        <Tile name="Telegram CTA bosish" value={has('article_cta_click') ? fmtInt(a.ctaClicks) : NO_DATA} sub={ctr ? `CTR ${fmtRatio(ctr)} (${frac(ctr)})` : sinceText(since, 'article_cta_click')} />
        <Tile name="Ulashishlar" value={has('share_click') ? fmtInt(a.shares) : NO_DATA} sub={sinceText(since, 'share_click')} />
        <Tile name="Tavsiya bosish" value={has('rec_click') ? fmtInt(a.rec) : NO_DATA} sub={sinceText(since, 'rec_click')} />
        <Tile name="Markdown so‘rovlari" value={has('markdown_fetch') ? fmtInt(mdTotal) : NO_DATA} sub={sinceText(since, 'markdown_fetch')} />
      </div>

      <Section id="daily" title="Kunlik ko‘rishlar" hint="Bo‘sh kunlar 0 bilan — faqat ma’lumot yig‘ila boshlagan kundan keyin.">
        <DailyChart points={r.daily} label="Ko‘rishlar" />
      </Section>

      <div className="st-grid2">
        <Section id="locales" title="Tillar bo‘yicha" hint="Til filtridan qat’i nazar, tanlangan davr.">
          <Table
            empty=""
            head={['Til', 'Ko‘rishlar', 'O‘qib chiqish', 'CTA bosish', 'Ulashish']}
            rows={STATS_LOCALES.map((l) => {
              const x = r.perLocale[l]
              return [
                LOC(l),
                has('pageview') ? fmtInt(x.views.total) : NO_DATA,
                has('read_complete') ? fmtRatio(ratio(x.readComplete, x.readBase)) : NO_DATA,
                has('article_cta_click') ? fmtInt(x.ctaClicks) : NO_DATA,
                has('share_click') ? fmtInt(x.shares) : NO_DATA,
              ]
            })}
          />
        </Section>

        <Section id="sources" title="Kirish manbalari" hint="Kanal → manba (tashqi referrer bo‘yicha). Referrer’siz AI trafigi “To‘g‘ridan” ga tushishi mumkin.">
          <Table
            empty={has('article_landing') ? 'Tanlangan davrda kirish yozuvi yo‘q.' : `${NO_DATA}.`}
            head={['Kanal → manba', 'Kirishlar', 'Ulush']}
            rows={sources.map(([k, n]) => [sourceLabel(k), fmtInt(n), fmtRatio(ratio(n, sources.reduce((s, x) => s + x[1], 0)))])}
          />
        </Section>

        <Section id="cta" title="Telegram CTA joylashuvlari" hint="Ko‘rinish / bosish / CTR. Bosish — kanalga o‘tish, obuna emas.">
          <Table
            empty={has('article_cta_view') ? 'Tanlangan davrda CTA yozuvi yo‘q.' : `${NO_DATA}.`}
            head={['Joylashuv', 'Ko‘rindi', 'Bosildi', 'CTR']}
            rows={placements.map(([k, c]) => [PLACEMENT_LABELS[k] ?? k, fmtInt(c.views), fmtInt(c.clicks), `${fmtRatio(ratio(c.clicks, c.views))}`])}
          />
        </Section>

        <Section id="shares" title="Ulashishlar" hint="Tarmoq bo‘yicha ulashish tugmasi bosilishi.">
          <Table
            empty={has('share_click') ? 'Tanlangan davrda ulashish yo‘q.' : `${NO_DATA}.`}
            head={['Tarmoq', 'Bosildi']}
            rows={shares.map(([k, n]) => [SHARE_LABELS[k] ?? k, fmtInt(n)])}
          />
        </Section>

        <Section id="markdown" title="Markdown so‘rovlari (AI agentlar)" hint="Holat kodi bo‘yicha: 200 — berildi, 304 — o‘zgarmagan, 404 — topilmadi.">
          <Table
            empty=""
            head={['Holat', 'So‘rovlar']}
            rows={has('markdown_fetch') ? ['200', '304', '404'].map((k) => [k, fmtInt(a.markdown[k] ?? 0)]) : [[NO_DATA, '—']]}
          />
        </Section>

        <Section id="seo" title="SEO/GEO ball (oxirgi tekshiruv)" hint="seo-geo-audits: har til bo‘yicha oxirgi nashr urinishi.">
          <Table
            empty={`${NO_DATA}: bu maqola uchun SEO/GEO tekshiruvi yozuvi yo‘q.`}
            head={['Til', 'SEO (avto)', 'GEO (avto)', 'SEO (tahrirchi)', 'GEO (tahrirchi)', 'Natija', 'Sana']}
            rows={r.audits.map((x) => [LOC(x.locale), x.autoSeo ?? '—', x.autoGeo ?? '—', x.editorSeo ?? '—', x.editorGeo ?? '—', RESULT_LABELS[x.result] ?? (x.result || '—'), fmtDate(x.at)])}
          />
        </Section>
      </div>

      <Section id="urls" title="Ochiq URL’lar" hint="Faqat nashr qilingan tillar.">
        {urls.length ? (
          <ul>
            {urls.map((u) => (
              <li key={u.locale}>
                {LOC(u.locale)}:{' '}
                <a href={u.url} target="_blank" rel="noopener noreferrer">
                  {u.url} ↗
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <div className="qa-empty">Nashr qilingan til yo‘q.</div>
        )}
      </Section>

      <Section id="not-connected" title="Ulanmagan manbalar" hint="Bu manbalar uchun raqam ko‘rsatilmaydi.">
        <Table
          empty=""
          head={['Manba', 'Holat']}
          rows={[
            ['Google Search Console (ko‘rinish, bosish, pozitsiya)', <Pill key="p" tone="off">{NOT_CONNECTED}</Pill>],
            ['Telegram post ko‘rishlari', <Pill key="p" tone="off">{NOT_CONNECTED}</Pill>],
            ['Noyob o‘quvchilar', <Pill key="p" tone="off">O‘lchanmaydi</Pill>],
          ]}
        />
      </Section>
      <Note />
    </div>
  )
}

const RESULT_LABELS: Record<string, string> = { pass: 'O‘tdi', blocked: 'Bloklandi', override: 'Tahrirchi bahosi bilan' }
