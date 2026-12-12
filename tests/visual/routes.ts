/**
 * V26 yo‘li ↔ yangi sayt URL’i xaritasi.
 * `site: null` — sahifa hali qurilmagan; vizual taqqoslash o‘tkazib yuboriladi.
 * Har bosqichda sahifa tayyor bo‘lganda `site` to‘ldiriladi.
 */
export type VisualRoute = {
  name: string
  v26: string
  site: string | null
  /** V26 kartalari ma’lumot tartibida; sayt eng yangisini birinchi ko‘rsatadi — etalon shunga saralanadi. */
  sortCards?: boolean
  /** Sahifani bir marta qayta yuklab solishtirish (etalon ham shunday olinadi: V26 “avvalgi tashrif”ni ko‘rsatadi). */
  reload?: boolean
}

export const visualRoutes: VisualRoute[] = [
  { name: 'home', v26: '#/', site: '/uz/' },
  { name: 'news', v26: '#/news', site: '/uz/yangiliklar/' },
  { name: 'analysis', v26: '#/category/Tahlil', site: '/uz/tahlil/', sortCards: true },
  { name: 'explainers', v26: '#/category/Amaliy%20izoh', site: '/uz/amaliy-izoh/', sortCards: true },
  { name: 'editors', v26: '#/editors', site: '/uz/muharrir-tanlovi/' },
  { name: 'category-banklar', v26: '#/category/Banklar', site: '/uz/banklar/', sortCards: true },
  { name: 'ai', v26: '#/ai', site: '/uz/si/' },
  { name: 'article', v26: '#/article/banklar-kiberxavfsizligi-talablari-loyihasi', site: '/uz/banklar/banklar-kiberxavfsizligi-talablari-loyihasi/' },
  { name: 'topics', v26: '#/topics', site: '/uz/mavzular/' },
  { name: 'topic-islamic', v26: '#/topic/islamic', site: '/uz/mavzu/islomiy-moliya/' },
  { name: 'bank-a', v26: '#/bank/bank-a', site: '/uz/tashkilot/bank-a/' },
  { name: 'data', v26: '#/data', site: '/uz/data/' },
  { name: 'currency-usd', v26: '#/currency/usd', site: '/uz/valyuta/usd/' },
  { name: 'digest-morning', v26: '#/digest/morning/2026-11-28', site: '/uz/dayjest/tongi/2026-11-28/' },
  { name: 'digest-morning-latest', v26: '#/digest/morning', site: '/uz/dayjest/tongi/' },
  { name: 'digest-archive', v26: '#/digest-archive', site: '/uz/dayjest/' },
  // Bo‘sh so‘rovda V26 butun namunaviy indeksini chiqaradi (ma’lumotga bog‘liq); taqqoslash aniq so‘rovlar bilan.
  { name: 'search', v26: '#/search?q=limit', site: '/uz/qidiruv/?q=limit' },
  { name: 'search-none', v26: '#/search?q=xyzzy', site: '/uz/qidiruv/?q=xyzzy' },
  { name: 'saved', v26: '#/saved', site: '/uz/saqlanganlar/' },
  { name: 'mypuls', v26: '#/mypuls', site: '/uz/mening-pulsim/', reload: true },
  { name: 'author-founder', v26: '#/author/founder', site: '/uz/authors/abdulla-butaev/' },
  { name: 'premium', v26: '#/premium', site: '/uz/premium/', sortCards: true },
  { name: 'about', v26: '#/about', site: '/uz/haqida/' },
  { name: 'not-found', v26: '#/xyz', site: '/uz/xyz/' },
  { name: 'product-business-account', v26: '#/product/business-account', site: '/uz/mahsulot/business-account/' },
  { name: 'document-bank-a', v26: '#/document/doc-bank-a', site: '/uz/hujjat/bank-a-xizmat-va-malumotlar-hujjati/' },
  { name: 'policy', v26: '#/policy', site: '/uz/tahririy-siyosat/' },
  { name: 'corrections', v26: '#/corrections', site: '/uz/tuzatishlar/' },
  { name: 'contact', v26: '#/contact', site: '/uz/aloqa/' },
  { name: 'author-editorial', v26: '#/author/editorial', site: '/uz/authors/puls-tahririyati/' },
]

/** Tayyorlik mezonlaridagi kengliklar (PLAN.md 0-bo‘lim). */
export const widths = [360, 390, 768, 1280, 1440] as const
