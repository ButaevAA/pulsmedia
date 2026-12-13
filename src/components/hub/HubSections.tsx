import Link from 'next/link'

import type { Article, Organization, Regulation, Source } from '@/payload-types'
import { sectionOf } from '@/lib/articles'
import { csvHref, isPublicLicense, jsonHref, LICENSE_NAME, LICENSE_URL } from '@/lib/data-core'
import type { HubDictionary } from '@/lib/dict-hub'
import { apiUrl, hubHref, hubSite, isThin, LIST_SECTIONS, mainUrl, type ListSection, type OrgSection } from '@/lib/hub'
import { articleDate, datasetDate, orgDate, type HubDataset, type IslamicFinance, type SectionStat } from '@/lib/hub-data'
import type { Locale } from '@/lib/i18n'
import { DOC_STATUSES, DOC_TYPES, docStatusLabel, docTypeLabel, legalForceOf } from '@/lib/regulations'
import { articleHref, href } from '@/lib/routes'
import type { SearchItem } from '@/lib/search'

import { Ext, HubDate, HubHead, HubLd, ThinNote } from './HubParts'

/**
 * Hub bo‘limlari (server komponentlari). Faqat V26 klasslari: .v5-table, .v5-panel, .v5-newsrow, .v5-topic-panel,
 * .v5-filters, .v5-searchform; inline style faqat oddiy joylashuv uchun (InfoPage kabi).
 */

type Base = { locale: Locale; h: HubDictionary }
const rel = <T,>(v: unknown): T | null => (v && typeof v === 'object' ? (v as T) : null)
const articleUrl = (locale: Locale, a: Article) => mainUrl(articleHref(locale, sectionOf(a)?.key, a.slug))
const sourceUrl = (v: unknown) => rel<Source>(v)?.url ?? null

// ——— Bosh sahifa ———

export function HubHome({ locale, h, stats, total, lastmod }: Base & { stats: Record<ListSection, SectionStat>; total: number; lastmod: string | null }) {
  const cards = [...LIST_SECTIONS, 'about' as const]
  return (
    <section>
      <HubLd
        locale={locale}
        path={hubHref(locale)}
        name={h.homeTitle}
        description={h.homeLead}
        lastmod={lastmod}
        items={cards.map((s) => ({ name: h.sections[s].title, url: hubSite() + hubHref(locale, s) }))}
      />
      <HubHead locale={locale} h={h} title={h.homeTitle} lead={h.homeLead} count={total} lastmod={lastmod} mainHref={mainUrl(href(locale))} apiHref={mainUrl(href(locale, 'developers'))} />
      <div className="v5-topics-grid">
        {cards.map((s) => {
          const st = s === 'about' ? null : stats[s]
          return (
            <article className="v5-topic-panel" key={s}>
              <div className="v5-kicker">{st ? `${st.count} ${h.items}` : h.kicker}</div>
              <h2>
                <Link href={hubHref(locale, s)}>{h.sections[s].title}</Link>
              </h2>
              <p>{h.sections[s].lead}</p>
              {st ? (
                <div className="v5-tiny">
                  {h.updated}: <HubDate value={st.lastmod} locale={locale} h={h} />
                  {isThin(st.count) ? ` · ${h.thin}` : null}
                </div>
              ) : null}
            </article>
          )
        })}
      </div>
    </section>
  )
}

// ——— Banklar / fintex / to‘lovlar ———

export function HubOrgs({ locale, h, section, orgs, stat }: Base & { section: OrgSection; orgs: Organization[]; stat: SectionStat }) {
  const s = h.sections[section]
  return (
    <section>
      <HubLd
        locale={locale}
        path={hubHref(locale, section)}
        name={s.title}
        description={s.lead}
        lastmod={stat.lastmod}
        items={orgs.map((o) => ({ name: o.name, url: mainUrl(href(locale, 'organization', o.slug)) }))}
      />
      <HubHead locale={locale} h={h} title={s.title} lead={s.lead} count={stat.count} lastmod={stat.lastmod} mainHref={mainUrl(href(locale, section))} apiHref={apiUrl('/entities/', locale)} />
      {isThin(stat.count) ? <ThinNote h={h} count={stat.count} /> : null}
      {orgs.length ? (
        <div className="v5-table-wrap">
          <table className="v5-table">
            <thead>
              <tr>
                <th>{h.name}</th>
                <th>{h.status}</th>
                <th>{h.licence}</th>
                <th>{h.asOf}</th>
                <th>{h.source}</th>
                <th>{h.mainPage}</th>
                <th>{h.api}</th>
              </tr>
            </thead>
            <tbody>
              {orgs.map((o) => {
                const lic = o.license
                const status = lic?.status ? h.licenceStatus[lic.status] : o.status || '—'
                const source = sourceUrl(lic?.sourceRef) || (o.sources ?? []).map(sourceUrl).find(Boolean) || o.website || null
                return (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.name}</strong>
                    </td>
                    <td>{status}</td>
                    <td>{lic?.number || '—'}</td>
                    <td>
                      <HubDate value={orgDate(o)} locale={locale} h={h} />
                    </td>
                    <td>
                      <Ext href={source}>{source === o.website ? h.website : h.source}</Ext>
                    </td>
                    <td>
                      <a href={mainUrl(href(locale, 'organization', o.slug))}>{h.open}</a>
                    </td>
                    <td>
                      <a href={apiUrl(`/entities/${encodeURIComponent(o.slug)}/`, locale)}>JSON</a>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  )
}

// ——— Datasetlar va statistika ———

function DatasetFacts({ locale, h, d }: Base & { d: HubDataset }) {
  const { ds, version } = d
  const open = isPublicLicense(ds.license)
  const rows: [string, React.ReactNode][] = [
    [h.unit, [ds.unit, ds.currency].filter(Boolean).join(', ') || '—'],
    [h.frequency, h.freq[ds.periodType] ?? ds.periodType],
    [h.coverage, ds.coverage || (ds.years.length ? `${ds.years[0]}–${ds.years.at(-1)}` : '—')],
    [h.licence, open ? <a href={LICENSE_URL}>{LICENSE_NAME}</a> : '—'],
    [
      h.version,
      version?.version ? (
        <>
          v{version.version} · <HubDate value={version.approvedAt} locale={locale} h={h} />
        </>
      ) : (
        <HubDate value={ds.updatedAt} locale={locale} h={h} />
      ),
    ],
    [h.source, ds.doc?.url ? <a href={ds.doc.url}>{ds.doc.title || h.source}</a> : ds.doc?.title || '—'],
  ]
  return (
    <div className="v5-source-modal-grid">
      {rows.map(([k, v]) => (
        <div key={k}>
          <span>{k}</span>
          <div>{v}</div>
        </div>
      ))}
    </div>
  )
}

function DatasetLinks({ locale, h, d }: Base & { d: HubDataset }) {
  const { ds } = d
  return (
    <div className="v5-actions v5-space">
      <a className="v5-btn v5-btn-small" href={mainUrl(href(locale, 'data', ds.slug))}>
        {h.mainPage}
      </a>
      <a className="v5-btn v5-btn-small" href={mainUrl(csvHref(locale, ds))}>
        {h.download} CSV
      </a>
      <a className="v5-btn v5-btn-small" href={mainUrl(jsonHref(locale, ds))}>
        {h.download} JSON
      </a>
      <a className="v5-btn v5-btn-small" href={apiUrl(`/datasets/${encodeURIComponent(ds.slug)}/`, locale)}>
        {h.api}
      </a>
    </div>
  )
}

export function HubDatasets({ locale, h, datasets, stat }: Base & { datasets: HubDataset[]; stat: SectionStat }) {
  const s = h.sections.datasets
  return (
    <section>
      <HubLd
        locale={locale}
        path={hubHref(locale, 'datasets')}
        name={s.title}
        description={s.lead}
        lastmod={stat.lastmod}
        items={datasets.map((d) => ({ name: d.ds.name, url: mainUrl(href(locale, 'data', d.ds.slug)) }))}
      />
      <HubHead locale={locale} h={h} title={s.title} lead={s.lead} count={stat.count} lastmod={stat.lastmod} mainHref={mainUrl(href(locale, 'data'))} apiHref={apiUrl('/datasets/', locale)} />
      {isThin(stat.count) ? <ThinNote h={h} count={stat.count} /> : null}
      <div style={{ display: 'grid', gap: 23 }}>
        {datasets.map((d) => (
          <article className="v5-data-panel" key={d.ds.id} id={d.ds.slug}>
            <h2>{d.ds.name}</h2>
            {d.ds.description ? <p className="v5-sub">{d.ds.description}</p> : null}
            <DatasetFacts locale={locale} h={h} d={d} />
            {d.ds.method ? (
              <p className="v5-sub v5-space">
                <strong>{h.method}:</strong> {d.ds.method}
              </p>
            ) : null}
            {d.ds.limitations ? (
              <p className="v5-sub">
                <strong>{h.limitations}:</strong> {d.ds.limitations}
              </p>
            ) : null}
            <DatasetLinks locale={locale} h={h} d={d} />
          </article>
        ))}
      </div>
    </section>
  )
}

/** Statistika: datasetlar mavzu bo‘yicha guruhlanmaydi (mavzu maydoni yo‘q) — shuning uchun metodika sahifasi. */
export function HubStatistics({ locale, h, datasets, stat }: Base & { datasets: HubDataset[]; stat: SectionStat }) {
  const s = h.sections.statistics
  return (
    <section>
      <HubLd
        locale={locale}
        path={hubHref(locale, 'statistics')}
        name={s.title}
        description={s.lead}
        lastmod={stat.lastmod}
        items={datasets.map((d) => ({ name: d.ds.name, url: mainUrl(href(locale, 'data', d.ds.slug)) }))}
      />
      <HubHead locale={locale} h={h} title={s.title} lead={s.lead} count={stat.count} lastmod={stat.lastmod} mainHref={mainUrl(href(locale, 'data'))} apiHref={apiUrl('/datasets/', locale)} />
      {isThin(stat.count) ? <ThinNote h={h} count={stat.count} /> : null}
      <div className="v5-panel">
        {h.statisticsMethod.map((p, i) => (
          <p key={i} style={{ marginBottom: 12 }}>
            {p}
          </p>
        ))}
        <p>
          <a className="v5-link" href={LICENSE_URL}>
            {LICENSE_NAME}
          </a>{' '}
          ·{' '}
          <a className="v5-link" href={mainUrl(href(locale, 'policy'))}>
            {h.editorialPolicy}
          </a>
        </p>
      </div>
      <div className="v5-block">
        <div className="v5-sectionhead">
          <h2>{h.datasets}</h2>
          <Link className="v5-link" href={hubHref(locale, 'datasets')}>
            {h.sections.datasets.title} →
          </Link>
        </div>
        {datasets.map((d) => (
          <div className="v5-newsrow" key={d.ds.id}>
            <span className="v5-genre">{h.freq[d.ds.periodType] ?? d.ds.periodType}</span>
            <h3>
              <Link href={`${hubHref(locale, 'datasets')}#${d.ds.slug}`}>{d.ds.name}</Link>
            </h3>
            {d.ds.method ? (
              <p className="v5-sub">
                <strong>{h.method}:</strong> {d.ds.method}
              </p>
            ) : null}
            {d.ds.limitations ? (
              <p className="v5-sub">
                <strong>{h.limitations}:</strong> {d.ds.limitations}
              </p>
            ) : null}
            <div className="v5-metadata">
              <span>
                {h.version}: <HubDate value={datasetDate(d)} locale={locale} h={h} />
              </span>
              {d.ds.doc?.url ? (
                <>
                  <span>·</span>
                  <a href={d.ds.doc.url}>{h.source}</a>
                </>
              ) : null}
              <span>·</span>
              <a href={mainUrl(href(locale, 'data', d.ds.slug))}>{h.mainPage}</a>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

// ——— Regulyatsiya ———

function RegulationRow({ locale, h, r, now }: Base & { r: Regulation; now: Date }) {
  const force = legalForceOf(r, now)
  const issuer = rel<Organization>(r.issuer)
  const source = r.originalUrl || sourceUrl(r.sourceRef)
  return (
    <tr>
      <td>
        <a href={mainUrl(href(locale, 'document', r.slug))}>{r.title}</a>
      </td>
      <td>{r.typeText || docTypeLabel(r.docType, locale)}</td>
      <td>{r.statusText || docStatusLabel(r.status, locale)}</td>
      <td>{force ? h.legalForceLabels[force] : '—'}</td>
      <td>{r.officialId || '—'}</td>
      <td>
        <HubDate value={r.adoptedAt || r.publishedAt} locale={locale} h={h} />
      </td>
      <td>
        <HubDate value={r.effectiveAt} locale={locale} h={h} />
      </td>
      <td>{issuer ? <a href={mainUrl(href(locale, 'organization', issuer.slug))}>{issuer.name}</a> : '—'}</td>
      <td>
        <Ext href={source}>{h.source}</Ext>
      </td>
      <td>
        <a href={apiUrl(`/regulations/${encodeURIComponent(r.slug)}/`, locale)}>JSON</a>
      </td>
    </tr>
  )
}

export function RegulationTable({ locale, h, regs, now }: Base & { regs: Regulation[]; now: Date }) {
  return (
    <div className="v5-table-wrap">
      <table className="v5-table">
        <thead>
          <tr>
            <th>{h.name}</th>
            <th>{h.docType}</th>
            <th>{h.status}</th>
            <th>{h.legalForce}</th>
            <th>{h.number}</th>
            <th>{h.adopted}</th>
            <th>{h.effective}</th>
            <th>{h.issuer}</th>
            <th>{h.source}</th>
            <th>{h.api}</th>
          </tr>
        </thead>
        <tbody>
          {regs.map((r) => (
            <RegulationRow key={r.id} locale={locale} h={h} r={r} now={now} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function HubRegulations({ locale, h, regs, stat, filter, now }: Base & { regs: Regulation[]; stat: SectionStat; filter: { type: string; status: string }; now: Date }) {
  const s = h.sections.regulations
  return (
    <section>
      <HubLd
        locale={locale}
        path={hubHref(locale, 'regulations')}
        name={s.title}
        description={s.lead}
        lastmod={stat.lastmod}
        items={regs.map((r) => ({ name: r.title, url: mainUrl(href(locale, 'document', r.slug)) }))}
      />
      <HubHead locale={locale} h={h} title={s.title} lead={s.lead} count={stat.count} lastmod={stat.lastmod} apiHref={apiUrl('/regulations/', locale)} />
      {isThin(stat.count) ? <ThinNote h={h} count={stat.count} /> : null}
      <form className="v5-filters" method="get" action={hubHref(locale, 'regulations')}>
        <label className="v5-field">
          {h.docType}
          <select className="v5-select" name="type" defaultValue={filter.type}>
            <option value="">{h.all}</option>
            {DOC_TYPES.map((t) => (
              <option key={t} value={t}>
                {docTypeLabel(t, locale)}
              </option>
            ))}
          </select>
        </label>
        <label className="v5-field">
          {h.status}
          <select className="v5-select" name="status" defaultValue={filter.status}>
            <option value="">{h.all}</option>
            {DOC_STATUSES.map((t) => (
              <option key={t} value={t}>
                {docStatusLabel(t, locale)}
              </option>
            ))}
          </select>
        </label>
        <button className="v5-btn" type="submit">
          {h.filter}
        </button>
      </form>
      {regs.length ? <RegulationTable locale={locale} h={h} regs={regs} now={now} /> : <div className="v5-empty">{h.noResults}</div>}
    </section>
  )
}

// ——— Materiallar (islomiy moliya, tadqiqotlar, savollar) ———

function ArticleRow({ locale, h, a, title, children }: Base & { a: Article; title?: string; children?: React.ReactNode }) {
  return (
    <div className="v5-newsrow">
      <h3>
        <a href={articleUrl(locale, a)}>{title || a.title}</a>
      </h3>
      {children}
      <div className="v5-metadata">
        <span>
          {h.published}: <HubDate value={a.publishedAt} locale={locale} h={h} />
        </span>
        <span>·</span>
        <span>
          {h.updated}: <HubDate value={articleDate(a)} locale={locale} h={h} />
        </span>
        <span>·</span>
        <span>
          {(a.sources ?? []).length} {h.sources}
        </span>
        <span>·</span>
        <a href={apiUrl(`/articles/${a.id}/`, locale)}>{h.api}</a>
      </div>
    </div>
  )
}

export function HubIslamic({ locale, h, data, stat, now }: Base & { data: IslamicFinance; stat: SectionStat; now: Date }) {
  const s = h.sections['islamic-finance']
  return (
    <section>
      <HubLd
        locale={locale}
        path={hubHref(locale, 'islamic-finance')}
        name={s.title}
        description={s.lead}
        lastmod={stat.lastmod}
        items={[
          ...data.articles.map((a) => ({ name: a.title ?? '', url: articleUrl(locale, a) })),
          ...data.products.map((p) => ({ name: p.name, url: mainUrl(href(locale, 'product', p.slug)) })),
          ...data.regulations.map((r) => ({ name: r.title, url: mainUrl(href(locale, 'document', r.slug)) })),
        ]}
      />
      <HubHead locale={locale} h={h} title={s.title} lead={s.lead} count={stat.count} lastmod={stat.lastmod} />
      {isThin(stat.count) ? <ThinNote h={h} count={stat.count} /> : null}
      {data.articles.length ? (
        <div className="v5-block">
          <div className="v5-sectionhead">
            <h2>{h.articles}</h2>
          </div>
          {data.articles.map((a) => (
            <ArticleRow key={a.id} locale={locale} h={h} a={a}>
              {a.lead ? <p className="v5-sub">{a.lead}</p> : null}
            </ArticleRow>
          ))}
        </div>
      ) : null}
      {data.products.length ? (
        <div className="v5-block">
          <div className="v5-sectionhead">
            <h2>{h.products}</h2>
          </div>
          {data.products.map((p) => {
            const provider = rel<Organization>(p.provider)
            return (
              <div className="v5-newsrow" key={p.id}>
                <span className="v5-genre">{p.categoryLabel || p.productType}</span>
                <h3>
                  <a href={mainUrl(href(locale, 'product', p.slug))}>{p.name}</a>
                </h3>
                {p.description ? <p className="v5-sub">{p.description}</p> : null}
                <div className="v5-metadata">
                  {provider ? (
                    <>
                      <a href={mainUrl(href(locale, 'organization', provider.slug))}>{provider.name}</a>
                      <span>·</span>
                    </>
                  ) : null}
                  <span>
                    {h.updated}: <HubDate value={p.updatedAt} locale={locale} h={h} />
                  </span>
                  {p.officialUrl ? (
                    <>
                      <span>·</span>
                      <a href={p.officialUrl}>{h.source}</a>
                    </>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      ) : null}
      {data.regulations.length ? (
        <div className="v5-block">
          <div className="v5-sectionhead">
            <h2>{h.regulations}</h2>
          </div>
          <RegulationTable locale={locale} h={h} regs={data.regulations} now={now} />
        </div>
      ) : null}
    </section>
  )
}

export function HubResearch({ locale, h, articles, stat }: Base & { articles: Article[]; stat: SectionStat }) {
  const s = h.sections.research
  return (
    <section>
      <HubLd locale={locale} path={hubHref(locale, 'research')} name={s.title} description={s.lead} lastmod={stat.lastmod} items={articles.map((a) => ({ name: a.title ?? '', url: articleUrl(locale, a) }))} />
      <HubHead locale={locale} h={h} title={s.title} lead={s.lead} count={stat.count} lastmod={stat.lastmod} mainHref={mainUrl(href(locale, 'analysis'))} />
      {isThin(stat.count) ? <ThinNote h={h} count={stat.count} /> : null}
      {articles.map((a) => {
        const datasets = (a.datasets ?? []).map((d) => rel<{ slug?: string | null; title?: string | null; name?: string | null }>(d)).filter(Boolean)
        return (
          <ArticleRow key={a.id} locale={locale} h={h} a={a}>
            {a.lead ? <p className="v5-sub">{a.lead}</p> : null}
            {a.period ? (
              <p className="v5-sub">
                <strong>{h.period}:</strong> {a.period}
              </p>
            ) : null}
            {a.methodology ? (
              <p className="v5-sub">
                <strong>{h.method}:</strong> {a.methodology}
              </p>
            ) : null}
            {a.limitations ? (
              <p className="v5-sub">
                <strong>{h.limitations}:</strong> {a.limitations}
              </p>
            ) : null}
            {datasets.length ? (
              <p className="v5-sub">
                <strong>{h.datasets}:</strong>{' '}
                {datasets.map((d, i) => (
                  <span key={i}>
                    {i ? ', ' : ''}
                    {d!.slug ? <a href={mainUrl(href(locale, 'data', d!.slug))}>{d!.title || d!.name || d!.slug}</a> : d!.title || d!.name}
                  </span>
                ))}
              </p>
            ) : null}
          </ArticleRow>
        )
      })}
    </section>
  )
}

export function HubQuestions({ locale, h, articles, stat }: Base & { articles: Article[]; stat: SectionStat }) {
  const s = h.sections.questions
  return (
    <section>
      <HubLd locale={locale} path={hubHref(locale, 'questions')} name={s.title} description={s.lead} lastmod={stat.lastmod} items={articles.map((a) => ({ name: a.intent || a.title || '', url: articleUrl(locale, a) }))} />
      <HubHead locale={locale} h={h} title={s.title} lead={s.lead} count={stat.count} lastmod={stat.lastmod} />
      {isThin(stat.count) ? <ThinNote h={h} count={stat.count} /> : null}
      {articles.map((a) => (
        <ArticleRow key={a.id} locale={locale} h={h} a={a} title={a.intent || a.title || undefined}>
          {a.lead ? (
            <p className="v5-sub">
              <strong>{h.answer}:</strong> {a.lead}
            </p>
          ) : null}
          <p className="v5-tiny">{a.title}</p>
        </ArticleRow>
      ))}
    </section>
  )
}

// ——— Qidiruv ———

export function HubSearch({ locale, h, q, results, typeLabels }: Base & { q: string; results: SearchItem[] | null; typeLabels: Record<string, string> }) {
  const s = h.sections.search
  return (
    <section>
      <HubHead locale={locale} h={h} title={s.title} lead={s.lead} />
      <form className="v5-searchform" method="get" action={hubHref(locale, 'search')} role="search">
        <input className="v5-input" type="search" name="q" defaultValue={q} placeholder={h.searchPlaceholder} aria-label={h.searchLabel} />
        <button className="v5-btn v5-btn-primary" type="submit">
          {h.searchSubmit}
        </button>
      </form>
      {results ? (
        <>
          <div className="v5-latest-head">
            <span>{h.results}</span>
            <span className="v5-tiny">{results.length}</span>
          </div>
          {results.length ? (
            results.slice(0, 100).map((x) => (
              <div className="v5-newsrow" key={`${x.type}:${x.url}`}>
                <span className="v5-genre">{typeLabels[x.type] ?? x.type}</span>
                <h3>
                  <a href={mainUrl(x.url)}>{x.title}</a>
                </h3>
                {x.desc ? <p className="v5-sub">{x.desc}</p> : null}
                {x.at ? <div className="v5-metadata">{x.at}</div> : null}
              </div>
            ))
          ) : (
            <div className="v5-empty v5-space">{h.noResults}</div>
          )}
        </>
      ) : null}
    </section>
  )
}

// ——— Hub haqida ———

export function HubAbout({ locale, h }: Base) {
  const s = h.sections.about
  return (
    <section style={{ maxWidth: 760, margin: 'auto' }}>
      <HubHead locale={locale} h={h} title={s.title} lead={s.lead} />
      <div className="v5-read-body">
        {h.aboutParagraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      <div className="v5-actions">
        <a className="v5-btn" href={mainUrl(href(locale, 'policy'))}>
          {h.editorialPolicy}
        </a>
        <a className="v5-btn" href={LICENSE_URL}>
          {LICENSE_NAME}
        </a>
        <a className="v5-btn" href={mainUrl(href(locale, 'developers'))}>
          {h.footerApi}
        </a>
        <a className="v5-btn" href={mainUrl(href(locale))}>
          {h.footerMain}
        </a>
      </div>
    </section>
  )
}
