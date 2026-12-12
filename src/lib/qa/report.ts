import type { QaArticle, QaAuthor } from './common'
import { indexingStatus, type IndexingStatus } from './indexing'
import { auditLinks, buildSiteIndex, SITE_HOSTS, type ExternalLinkRow, type InternalLinkRow } from './links'
import { metadataProblems, type MetadataRow } from './metadata'
import { readinessProblems, type ReadinessRow } from './readiness'
import { staleArticles, staleAuthors, type StaleArticleRow, type StaleAuthorRow } from './stale'
import { missingTranslations, type MissingTranslationRow } from './translations'

/** Butun ish ro‘yxati: olingan hujjatlar ustida sof hisob (DB so‘rovlari load.ts da). */
export type QaInput = {
  /** Nashr qilingan materiallar (nashr versiyasi), locale: 'all'. */
  published: QaArticle[]
  /** Eng so‘nggi versiyalar (draft ham), locale: 'all' — tayyorlik bo‘limi uchun. */
  latest: QaArticle[]
  sections: { id: number | string; key?: string | null }[]
  topics: { slug?: unknown }[]
  authors: QaAuthor[]
  organizations: { slug?: string | null }[]
  datasets: { slug?: string | null }[]
  redirects: { from?: string | null; to?: string | null }[]
  settings: Parameters<typeof indexingStatus>[0]
  now: Date
  siteHosts?: string[]
  /** So‘rov chegarasiga yetgan to‘plamlar (ro‘yxat to‘liq bo‘lmasligi mumkin). */
  truncated?: string[]
}

export type QaReport = {
  translations: MissingTranslationRow[]
  readiness: ReadinessRow[]
  metadata: MetadataRow[]
  links: { internal: InternalLinkRow[]; external: ExternalLinkRow[]; internalTotal: number }
  stale: { articles: StaleArticleRow[]; authors: StaleAuthorRow[] }
  indexing: IndexingStatus
  totals: { published: number; latest: number; authors: number }
  truncated: string[]
  generatedAt: string
}

export function buildReport(input: QaInput): QaReport {
  const sectionKeys = new Map(input.sections.filter((s) => s.key).map((s) => [String(s.id), String(s.key)]))
  const idx = buildSiteIndex({
    articles: input.published,
    sectionKeys,
    topics: input.topics,
    authors: input.authors,
    organizations: input.organizations,
    datasets: input.datasets,
    redirects: input.redirects,
  })
  return {
    translations: missingTranslations(input.published, sectionKeys),
    readiness: readinessProblems(input.latest, sectionKeys),
    metadata: metadataProblems(input.published, sectionKeys),
    links: auditLinks(input.published, idx, sectionKeys, input.siteHosts ?? SITE_HOSTS),
    stale: { articles: staleArticles(input.published, input.now, sectionKeys), authors: staleAuthors(input.authors, input.now) },
    indexing: indexingStatus(input.settings),
    totals: { published: input.published.length, latest: input.latest.length, authors: input.authors.length },
    truncated: input.truncated ?? [],
    generatedAt: input.now.toISOString(),
  }
}

/** Dashboard kartasi uchun sonlar. */
export function reportCounts(r: QaReport) {
  return {
    translations: r.translations.length,
    readiness: r.readiness.length,
    metadata: r.metadata.length,
    brokenLinks: r.links.internal.filter((l) => l.status === 'broken').length,
    stale: r.stale.articles.length + r.stale.authors.length,
    indexingEnabled: r.indexing.indexingEnabled,
  }
}

/** Ko‘rinish rollari: faqat muharrir va admin (serverda tekshiriladi). */
export const QA_ROLES = ['admin', 'editor'] as const
export const canSeeQa = (user: unknown) => (QA_ROLES as readonly string[]).includes(((user as { role?: string } | null | undefined)?.role) ?? '')
