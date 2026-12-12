import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import type { ReactNode } from 'react'

import { locales } from '../../../lib/i18n'
import { loadQaReport } from '../../../lib/qa/load'
import { DESCRIPTION_MAX, DESCRIPTION_MIN } from '../../../lib/qa/metadata'
import { READINESS_STATUS_LABEL } from '../../../lib/qa/readiness'
import { canSeeQa, reportCounts, type QaReport } from '../../../lib/qa/report'
import { STALE_DAYS } from '../../../lib/qa/stale'
import { TRANSLATION_STATUS_LABEL } from '../../../lib/qa/translations'
import { QA_TITLE, QA_VIEW_URL } from './constants'
import { ArticleCell, css, fmtDate, Pill, PublicLinks, score, Section, Table } from './ui'

/**
 * Admin “SEO/GEO QA” ish ro‘yxati (PLAN.md 7.6, 12; addendum 12). Faqat muharrir va admin: rol serverda tekshiriladi,
 * ma’lumot faqat ruxsat berilgandan keyin o‘qiladi. Public sahifalarga ta’sir qilmaydi.
 */
export async function QaView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const user = req.user
  if (!user) redirect(`/admin/login?redirect=${encodeURIComponent(QA_VIEW_URL)}`)
  const allowed = canSeeQa(user)
  const report = allowed ? await loadQaReport(req.payload, req) : null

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
        <style>{css}</style>
        <div className="qa-view">
          <h1>{QA_TITLE} ish ro‘yxati</h1>
          {report ? <QaReportBody report={report} /> : (
            <div className="qa-empty" role="alert">Ruxsat yo‘q: bu sahifa faqat muharrir va admin uchun.</div>
          )}
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}

const LOC = (l: string) => l.toUpperCase()

function QaReportBody({ report: r }: { report: QaReport }) {
  const c = reportCounts(r)
  const summary = [
    { id: 'translations', n: c.translations, label: 'Yetishmayotgan tarjimalar' },
    { id: 'readiness', n: c.readiness, label: 'Tayyorlik muammolari' },
    { id: 'metadata', n: c.metadata, label: 'Metadata muammolari (material × til)' },
    { id: 'links', n: c.brokenLinks, label: 'Singan ichki havolalar' },
    { id: 'stale', n: c.stale, label: 'Qayta tekshirish kerak' },
  ]
  return (
    <>
      <div className="qa-muted">
        Puls ichki tahririy QA ro‘yxati (Google formulasi emas). Hisoblangan: {fmtDate(r.generatedAt)} · nashr qilingan materiallar: {r.totals.published} · barcha materiallar: {r.totals.latest} · mualliflar: {r.totals.authors}.
      </div>
      {r.truncated.length > 0 && (
        <div className="qa-empty">So‘rov chegarasiga yetildi, ro‘yxat to‘liq bo‘lmasligi mumkin: {r.truncated.join(', ')}.</div>
      )}
      <nav className="qa-summary" aria-label="Bo‘limlar">
        {summary.map((s) => (
          <a key={s.id} href={`#${s.id}`}>
            <strong>{s.n}</strong>
            <span>{s.label}</span>
          </a>
        ))}
        <a href="#indexing">
          <strong>{c.indexingEnabled ? 'Yoqilgan' : 'O‘chiq'}</strong>
          <span>Indekslash</span>
        </a>
      </nav>

      <Section id="translations" title="1. Yetishmayotgan tarjimalar" count={r.translations.length} hint="Nashr qilingan, lekin RU yoki EN (yoki UZ) tilida live bo‘lmagan materiallar. Holat — “Tillar” yorlig‘idagi “Ushbu til holati”.">
        <Table
          empty="Hamma nashr qilingan materiallar uch tilda live."
          head={['Material', 'Live', 'Yetishmaydi', ...locales.map((l) => `${LOC(l)} holati`), 'Public']}
          rows={r.translations.map((t) => [
            <ArticleCell key="a" a={t} />,
            t.live.map(LOC).join(', ') || '—',
            <strong key="m">{t.missing.map(LOC).join(', ')}</strong>,
            ...locales.map((l) => TRANSLATION_STATUS_LABEL[t.statuses[l] ?? ''] ?? t.statuses[l] ?? '—'),
            <PublicLinks key="p" urls={t.publicUrls} />,
          ])}
        />
      </Section>

      <Section id="readiness" title="2. Nashrga tayyorlik muammolari" count={r.readiness.length} hint="Saqlangan tekshiruv natijasi (draft va nashr qilinganlar): to‘suvchilar va ogohlantirishlar. SEO/GEO ballari bo‘lsa — har til bo‘yicha, eng pasti yuqorida; ball hali hisoblanmagan bo‘lsa “—”.">
        <Table
          empty="Saqlangan tekshiruvda muammo yo‘q."
          head={['Material', 'Holat', 'To‘suvchi', 'Ogohl.', 'Birinchi xabarlar', ...locales.map((l) => `${LOC(l)} SEO / GEO`), 'Tekshirilgan', 'Public']}
          rows={r.readiness.map((x) => [
            <ArticleCell key="a" a={x} />,
            <span key="s">
              <Pill tone={x.status === 'fix' ? 'bad' : x.status === 'review' ? 'warn' : 'ok'}>{READINESS_STATUS_LABEL[x.status ?? ''] ?? x.status ?? '—'}</Pill>
              <div className="qa-muted">{x.articleStatus === 'published' ? 'Nashr qilingan' : 'Draft'}</div>
            </span>,
            x.blockingCount,
            x.warningsCount,
            <ul key="m">
              {x.messages.map((m, i) => (
                <li key={i} style={m.kind === 'blocking' ? { color: '#b42318' } : undefined}>{m.text}</li>
              ))}
            </ul>,
            ...locales.map((l) => `${score(x.scores?.[l].seo)} / ${score(x.scores?.[l].geo)}`),
            fmtDate(x.checkedAt),
            <PublicLinks key="p" urls={x.publicUrls} />,
          ])}
        />
      </Section>

      <Section id="metadata" title="3. Metadata muammolari" count={r.metadata.length} hint={`Har live til uchun: SEO title / meta description yo‘q yoki takroriy (sahifada chiqadigan qiymat bo‘yicha), muqova alt matni yo‘q, tavsif ${DESCRIPTION_MAX} belgidan uzun yoki ${DESCRIPTION_MIN} dan qisqa. Uzunlik — maslahat.`}>
        <Table
          empty="Metadata muammosi topilmadi."
          head={['Material', 'Til', 'Muammolar', 'Public']}
          rows={r.metadata.map((m) => [
            <ArticleCell key="a" a={m} />,
            LOC(m.locale),
            <ul key="i">
              {m.issues.map((i) => (
                <li key={i.code}>
                  {i.message}
                  {i.others?.length ? (
                    <>
                      {' '}
                      {i.others.slice(0, 5).map((id) => (
                        <a key={id} href={`/admin/collections/articles/${id}`} style={{ marginLeft: 4 }}>#{id}</a>
                      ))}
                    </>
                  ) : null}
                </li>
              ))}
            </ul>,
            <PublicLinks key="p" urls={m.publicUrls.filter((u) => u.locale === m.locale)} />,
          ])}
        />
      </Section>

      <Section id="links" title="4. Singan ichki havolalar" count={r.links.internal.length} hint={`Nashr qilingan materiallar matnidagi pulsnotes.uz va /{til}/… havolalari mavjud material, bo‘lim, mavzu, muallif, tashkilot va yo‘naltirishlar bilan solishtirildi (jami ${r.links.internalTotal} ta ichki havola). “Yo‘naltirish orqali” — ishlaydi, lekin havolani yangi manzilga almashtirish tavsiya etiladi.`}>
        <Table
          empty="Singan ichki havola topilmadi."
          head={['Material', 'Til', 'Havola', 'Matn', 'Holat', 'Izoh', 'Public']}
          rows={r.links.internal.map((l) => [
            <ArticleCell key="a" a={l} />,
            LOC(l.locale),
            <code key="u">{l.url}</code>,
            l.text || '—',
            l.status === 'broken' ? <Pill key="s" tone="bad">Topilmadi</Pill> : <Pill key="s" tone="warn">Yo‘naltirish orqali</Pill>,
            l.status === 'redirect' ? `→ ${l.target}` : l.reason ?? '—',
            <PublicLinks key="p" urls={l.publicUrls} />,
          ])}
        />
        <h3 style={{ marginTop: 24, fontSize: 16 }}>Tashqi havolalar · {r.links.external.length}</h3>
        <div className="qa-muted">Faqat ro‘yxat: tashqi saytlar tekshirilmaydi (tarmoq so‘rovi yuborilmaydi).</div>
        <Table
          empty="Tashqi havola yo‘q."
          head={['Material', 'Til', 'Host', 'Havola', 'Matn']}
          rows={r.links.external.map((l) => [
            <ArticleCell key="a" a={l} />,
            LOC(l.locale),
            l.host || '—',
            <a key="u" href={l.url} target="_blank" rel="noopener noreferrer nofollow" style={{ wordBreak: 'break-all' }}>{l.url}</a>,
            l.text || '—',
          ])}
        />
      </Section>

      <Section id="stale" title="5. Qayta tekshiriladigan materiallar va profillar" count={r.stale.articles.length + r.stale.authors.length} hint={`Manba/fakt qatorlarida tekshiruv sanasi yo‘q yoki ${STALE_DAYS} kundan eski bo‘lgan nashr qilingan materiallar; bio bo‘sh muallif profillari.`}>
        <Table
          empty="Barcha manba va faktlar yaqinda tekshirilgan."
          head={['Material', 'Qatorlar', 'Sanasiz', `${STALE_DAYS}+ kun`, 'Eng eski', 'Sabab', 'Public']}
          rows={r.stale.articles.map((s) => [
            <ArticleCell key="a" a={s} />,
            s.total,
            s.missing,
            s.old,
            fmtDate(s.oldest),
            s.reason,
            <PublicLinks key="p" urls={s.publicUrls} />,
          ])}
        />
        <h3 style={{ marginTop: 24, fontSize: 16 }}>Muallif profillari · {r.stale.authors.length}</h3>
        <Table
          empty="Barcha profillarda bio to‘ldirilgan."
          head={['Muallif', 'Qisqa bio yo‘q', 'To‘liq bio yo‘q', 'Bio tekshirilgan', 'Public']}
          rows={r.stale.authors.map((a) => [
            <span key="n">
              <a href={a.adminUrl}>{a.name}</a>
              {a.isFounder && <span className="qa-muted"> · asoschi</span>}
              {a.kind === 'organization' && <span className="qa-muted"> · tahririyat</span>}
            </span>,
            a.shortBioMissing.map(LOC).join(', ') || '—',
            a.bioMissing.map(LOC).join(', ') || '—',
            a.reviewStale ? <Pill key="r" tone="warn">{a.bioReviewedAt ? fmtDate(a.bioReviewedAt) : 'Hech qachon'}</Pill> : fmtDate(a.bioReviewedAt),
            a.publicUrl ? <a key="p" href={a.publicUrl} target="_blank" rel="noopener noreferrer">UZ ↗</a> : '—',
          ])}
        />
      </Section>

      <Section id="indexing" title="6. Indekslash holati" hint="Sayt sozlamalari → “Botlar va indekslar”. Tasdiqlash kodlarining qiymati ko‘rsatilmaydi, faqat bor/yo‘q.">
        <div className="qa-kv">
          <span>Indekslash (robots.txt, IndexNow)</span>
          <span>{r.indexing.indexingEnabled ? <Pill tone="ok">Yoqilgan</Pill> : <Pill tone="bad">O‘chiq — robots.txt “Disallow: /”</Pill>}</span>
          {r.indexing.crawlers.map((cr) => (
            <FragmentKV key={cr.key} k={cr.label} v={cr.enabled ? <Pill tone="ok">Ruxsat</Pill> : <Pill tone="off">Yopiq</Pill>} />
          ))}
          {r.indexing.verification.map((v) => (
            <FragmentKV key={v.key} k={`${v.label}: tasdiqlash kodi`} v={v.present ? <Pill tone="ok">Bor</Pill> : <Pill tone="off">Yo‘q</Pill>} />
          ))}
          <span>Fayllar</span>
          <span className="qa-links">
            {r.indexing.files.map((f) => (
              <a key={f.url} href={f.url} target="_blank" rel="noopener noreferrer">{f.label} ↗</a>
            ))}
          </span>
          {r.indexing.external.map((e) => (
            <FragmentKV key={e.label} k={e.label} v={<span className="qa-muted">{e.status}</span>} />
          ))}
        </div>
        <p className="qa-muted" style={{ marginTop: 12 }}>Search Console va boshqa o‘lchov xizmatlari ulanmaguncha taxminiy son ko‘rsatilmaydi (PLAN.md 7.6).</p>
      </Section>
    </>
  )
}

const FragmentKV = ({ k, v }: { k: string; v: ReactNode }) => (
  <>
    <span>{k}</span>
    <span>{v}</span>
  </>
)
