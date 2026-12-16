import 'server-only'

import type { Article, Topic } from '@/payload-types'

import { coverOf, isLiveIn, payloadClient, recentPool } from './articles'
import { homeOrder } from './home-order'
import type { Locale } from './i18n'

const asDocs = <T,>(list: unknown): T[] => (Array.isArray(list) ? list.filter((x): x is T => !!x && typeof x === 'object') : [])

export type HomeData = {
  lead: Article | null
  latest: Article[]
  briefs: Article[]
  dossiers: Topic[]
  analysis: Article[]
  explainers: Article[]
  followTopics: Topic[]
  timeline: { title: string; items: Article[] } | null
}

/**
 * Bosh sahifa: muharrir tanlovi (Homepage global) shu tilda nashr qilinganlar bilan.
 * Bo‘sh blok eng yangi materiallardan to‘ldiriladi, shuning uchun sahifa hech qachon bo‘sh qolmaydi.
 */
export async function getHome(locale: Locale, draft = false): Promise<HomeData> {
  const payload = await payloadClient()
  const g = await payload.findGlobal({ slug: 'homepage', locale, depth: 2, draft })
  // Avtomatik to‘ldirishda avval O‘zbekistonga oid eng yangi materiallar, keyin qolganlari (har guruh ichida -publishedAt).
  const pool = homeOrder(await recentPool(locale))
  // Jonli ko‘rinishda (draft) qoralamalar ham ko‘rinadi.
  // “Avtomatik” rejimda (standart) yangilik bloklari doim eng so‘nggi nashrlardan: qo‘lda tanlov qotib qolmaydi.
  const manual = (g as { mode?: string | null }).mode === 'manual'
  const liveAll = (list: unknown) => asDocs<Article>(list).filter((a) => (draft || a._status !== 'draft') && isLiveIn(a, locale))
  const live = (list: unknown) => (manual ? liveAll(list) : [])
  const used = new Set<number>()
  const take = (picked: Article[], fallback: (a: Article) => boolean, n: number) => {
    const out = (picked.length ? picked : pool.filter((a) => !used.has(a.id) && fallback(a))).slice(0, n)
    out.forEach((a) => used.add(a.id))
    return out
  }

  const leadPicked = live([g.lead])[0]
  const lead = leadPicked ?? pool.find((a) => coverOf(a)) ?? pool[0] ?? null
  if (lead) used.add(lead.id)
  const latest = take(live(g.latest).filter((a) => a.id !== lead?.id), (a) => a.format === 'news', 4)
  // Tahlil/izoh hali bo‘lmasa, lead yonidagi qisqa ro‘yxat ham yangiliklardan to‘ladi (bo‘sh qolmasin).
  const editorsPicks = live(g.editorsPicks)
  let briefs = take(editorsPicks, (a) => a.format !== 'news', 3)
  if (!editorsPicks.length && briefs.length < 3) briefs = [...briefs, ...take([], () => true, 3 - briefs.length)]
  const analysis = take(live(g.analysis), (a) => a.format === 'analysis', 3)
  const explainers = take(live(g.explainers), (a) => a.format === 'explainer', 3)

  const topics = asDocs<Topic>(g.dossiers)
  const follow = asDocs<Topic>(g.followTopics)
  let fallbackTopics: Topic[] = []
  if (!topics.length || !follow.length) {
    fallbackTopics = (await payload.find({ collection: 'topics', locale, depth: 1, limit: 6, sort: ['order', 'id'], where: { followable: { equals: true } } })).docs
  }
  const timelineItems = liveAll(g.timeline?.items).sort((a, b) => Date.parse(a.publishedAt ?? '') - Date.parse(b.publishedAt ?? ''))
  const timelineTopic = asDocs<Topic>([g.timeline?.topic])[0]
  const timelineTitle = g.timeline?.title || timelineTopic?.name || ''

  return {
    lead,
    latest,
    briefs,
    dossiers: (topics.length ? topics : fallbackTopics.filter((t) => t.cover)).slice(0, 3),
    analysis,
    explainers,
    followTopics: (follow.length ? follow : fallbackTopics).slice(0, 3),
    timeline: timelineItems.length && timelineTitle ? { title: timelineTitle, items: timelineItems } : null,
  }
}

/** Bugungi sana (Toshkent vaqti). Testlarda PULS_TODAY bilan qotiriladi. */
export function todayISO(): string {
  return process.env.PULS_TODAY || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date())
}
