/** 6. Indekslash holati: SiteSettings dagi o‘chirgichlar va tasdiqlash kodlari (qiymatlar ko‘rsatilmaydi, faqat bor/yo‘q). */
export type CrawlerToggle = { key: string; label: string; enabled: boolean }
export type IndexingStatus = {
  indexingEnabled: boolean
  crawlers: CrawlerToggle[]
  verification: { key: 'google' | 'bing' | 'yandex'; label: string; present: boolean }[]
  files: { label: string; url: string }[]
  /** Tashqi o‘lchov manbalari: hozircha ulanmagan, soxta son ko‘rsatilmaydi (PLAN.md 7.6). */
  external: { label: string; status: string }[]
}

type Settings = {
  indexingEnabled?: boolean | null
  crawlers?: Partial<Record<'searchBots' | 'userFetchers' | 'trainingBots' | 'googleExtended' | 'yandex', boolean | null>> | null
  googleVerification?: string | null
  bingVerification?: string | null
  yandexVerification?: string | null
} | null | undefined

const CRAWLERS: { key: 'searchBots' | 'userFetchers' | 'trainingBots' | 'googleExtended' | 'yandex'; label: string }[] = [
  { key: 'searchBots', label: 'Qidiruv botlari (OAI-SearchBot, Claude-SearchBot, PerplexityBot)' },
  { key: 'userFetchers', label: 'Foydalanuvchi so‘rovi (ChatGPT-User, Claude-User)' },
  { key: 'trainingBots', label: 'Model o‘qitish (GPTBot, ClaudeBot)' },
  { key: 'googleExtended', label: 'Google-Extended' },
  { key: 'yandex', label: 'YandexBot va YandexAdditional' },
]

export function indexingStatus(s: Settings): IndexingStatus {
  const has = (v: unknown) => typeof v === 'string' && v.trim().length > 0
  return {
    indexingEnabled: !!s?.indexingEnabled,
    // SiteSettings standarti: ruxsat (defaultValue: true) — maydon saqlanmagan bo‘lsa ham yoqilgan hisoblanadi.
    crawlers: CRAWLERS.map((c) => ({ ...c, enabled: s?.crawlers?.[c.key] !== false })),
    verification: [
      { key: 'google', label: 'Google Search Console', present: has(s?.googleVerification) },
      { key: 'bing', label: 'Bing Webmaster', present: has(s?.bingVerification) },
      { key: 'yandex', label: 'Yandex Webmaster', present: has(s?.yandexVerification) },
    ],
    files: [
      { label: 'robots.txt', url: '/robots.txt' },
      { label: 'sitemap.xml', url: '/sitemap.xml' },
      { label: 'news-sitemap.xml', url: '/news-sitemap.xml' },
    ],
    external: [
      { label: 'Google Search Console (impressions, clicks, CTR, position)', status: 'Ulanmagan — ma’lumot yo‘q' },
      { label: 'Bing Webmaster Tools', status: 'Ulanmagan — ma’lumot yo‘q' },
      { label: 'Yandex Webmaster', status: 'Ulanmagan — ma’lumot yo‘q' },
      { label: 'AI referral trafigi', status: 'O‘lchanmaydi (GEO Analytics hali yo‘q)' },
    ],
  }
}
