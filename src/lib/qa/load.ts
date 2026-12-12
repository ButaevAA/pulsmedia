import type { Payload, PayloadRequest, Where } from 'payload'

import type { QaArticle, QaAuthor } from './common'
import { buildReport, type QaInput, type QaReport } from './report'

/**
 * Ish ro‘yxati uchun ma’lumotni yig‘ish (server). So‘rovlar chegaralangan: har to‘plam PAGE_SIZE × MAX_PAGES dan oshmaydi,
 * oshsa `truncated` da qayd etiladi. Rol tekshiruvi chaqiruvchida (canSeeQa); bu yerda faqat o‘qish.
 */
export const PAGE_SIZE = 100
export const MAX_PAGES = 10

type FindArgs = Parameters<Payload['find']>[0]

async function findAll<T>(payload: Payload, req: PayloadRequest | undefined, args: Omit<FindArgs, 'page' | 'limit'>, label: string, truncated: string[]): Promise<T[]> {
  const out: T[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await payload.find({ ...args, page, limit: PAGE_SIZE, pagination: true, overrideAccess: true, req } as FindArgs)
    out.push(...(res.docs as T[]))
    if (!res.hasNextPage) return out
  }
  truncated.push(label)
  return out
}

const published: Where = { _status: { equals: 'published' } }

export async function loadQaInput(payload: Payload, req?: PayloadRequest, now = new Date()): Promise<QaInput> {
  const truncated: string[] = []
  const [pub, latest, sections, topics, authors, organizations, datasets, redirects, settings] = await Promise.all([
    findAll<QaArticle>(payload, req, {
      collection: 'articles',
      where: published,
      locale: 'all',
      depth: 1,
      sort: '-publishedAt',
      select: {
        title: true, slug: true, lead: true, seoTitle: true, seoDescription: true, translationStatus: true, body: true,
        cover: true, section: true, liveLocales: true, _status: true, workflow: true, sources: true, facts: true, updatedAt: true,
      },
    } as never, 'Nashr qilingan materiallar', truncated),
    findAll<QaArticle>(payload, req, {
      collection: 'articles',
      draft: true,
      locale: 'all',
      depth: 0,
      sort: '-updatedAt',
      select: { title: true, slug: true, readiness: true, _status: true, workflow: true, section: true, liveLocales: true, updatedAt: true },
    } as never, 'Materiallar (so‘nggi versiyalar)', truncated),
    findAll<{ id: number; key?: string }>(payload, req, { collection: 'sections', depth: 0, select: { key: true } } as never, 'Bo‘limlar', truncated),
    findAll<{ slug?: unknown }>(payload, req, { collection: 'topics', depth: 0, locale: 'all', select: { slug: true } } as never, 'Mavzular', truncated),
    findAll<QaAuthor>(payload, req, {
      collection: 'authors',
      depth: 0,
      locale: 'all',
      select: { name: true, slug: true, kind: true, isFounder: true, shortBio: true, bio: true, bioReviewedAt: true },
    } as never, 'Mualliflar', truncated),
    findAll<{ slug?: string }>(payload, req, { collection: 'organizations', depth: 0, select: { slug: true } } as never, 'Tashkilotlar', truncated),
    findAll<{ slug?: string }>(payload, req, { collection: 'datasets', depth: 0, select: { slug: true } } as never, 'Datasetlar', truncated),
    findAll<{ from?: string; to?: string }>(payload, req, { collection: 'redirects', depth: 0, select: { from: true, to: true } } as never, 'Yo‘naltirishlar', truncated),
    payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true, req }).catch(() => null),
  ])
  const extraHosts = (() => {
    try {
      return process.env.NEXT_PUBLIC_SITE_URL ? [new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname] : []
    } catch {
      return []
    }
  })()
  return {
    published: pub,
    latest,
    sections,
    topics,
    authors,
    organizations,
    datasets,
    redirects,
    settings: settings as QaInput['settings'],
    now,
    siteHosts: ['pulsnotes.uz', 'www.pulsnotes.uz', ...extraHosts.filter((h) => h !== 'localhost')],
    truncated,
  }
}

export async function loadQaReport(payload: Payload, req?: PayloadRequest, now = new Date()): Promise<QaReport> {
  return buildReport(await loadQaInput(payload, req, now))
}
