import type { Locale } from './i18n'
import { href } from './routes'

/**
 * Kesh yangilash rejasi: maqola nashr qilinganda (yoki o‘zgarganda, nashrdan olinganda) faqat shu
 * maqola ko‘rinadigan sahifalar yangilanadi, butun sayt emas.
 *
 * Ilgari har nashrda `revalidatePath('/{til}/', 'layout')` chaqirilardi: o‘sha tildagi BARCHA
 * sahifalar (100+ maqola, mavzu, muallif…) eskirgan deb belgilanardi va keyingi tashrifda (shu jumladan
 * qidiruv robotlari) har biri serverda qayta yig‘ilardi. 2 CPU’li serverda bu menyular sekin
 * ochilishiga olib keldi.
 *
 * Endi yangilanadi:
 * - maqolaning o‘zi (har nashr qilingan tilda; slug/bo‘lim o‘zgarsa eski manzil ham);
 * - shu tilning bosh sahifasi;
 * - ro‘yxatlar (bo‘lim, lenta, janr, muharrir tanlovi): ichki ISR manzili /{til}/{bo‘lim}/_p/{N}/
 *   (proxy.ts tashqi /{til}/{bo‘lim}/?page=N ni shu yerga rewrite qiladi). Yangi maqola hamma
 *   sahifalarni bittaga suradi, shuning uchun marshrut naqshi bilan bir chaqiriqda;
 * - maqola mavzulari va mualliflari sahifalari.
 * Qolgan sahifalar (boshqa maqolalar, “o‘xshash materiallar” bloklari) o‘z revalidate vaqti bilan yangilanadi.
 */
export type CachePlan = {
  /** Aniq manzillar: revalidatePath(path). */
  paths: string[]
  /** Marshrut naqshlari: revalidatePath(pattern, 'page'). */
  patterns: string[]
}

/** Ro‘yxat sahifalarining ISR marshruti (app/(frontend)/[lang]/[section]/%5Fp/[page]). Route group va `_p` (papka nomi %5Fp) bilan — Next.js revalidatePath naqshi shunday talab qiladi. */
export const LISTING_ROUTE_PATTERN = '/(frontend)/[lang]/[section]/_p/[page]'

export function articleCachePlan(input: {
  locales: readonly Locale[]
  /** Maqola manzillari (/{til}/{bo‘lim}/{slug}/), eski va yangi. */
  articlePaths: readonly (string | null | undefined)[]
  /** Tilga qarab mavzu sluglari (mavzu sahifasi /{til}/mavzu/{slug}/). */
  topicSlugs?: Partial<Record<Locale, readonly (string | null | undefined)[]>>
  /** Muallif sluglari (barcha tillarda bir xil). */
  authorSlugs?: readonly (string | null | undefined)[]
}): CachePlan {
  const paths = new Set<string>()
  for (const p of input.articlePaths) if (p) paths.add(p)
  for (const l of input.locales) {
    paths.add(href(l))
    for (const slug of input.topicSlugs?.[l] ?? []) if (slug) paths.add(href(l, 'topic', slug))
    for (const slug of input.authorSlugs ?? []) if (slug) paths.add(href(l, 'authors', slug))
  }
  return { paths: [...paths], patterns: input.locales.length ? [LISTING_ROUTE_PATTERN] : [] }
}

/** Faqat bosh sahifalar (Homepage global: bosh sahifa tanlovi va rejimi). */
export function homeCachePaths(all: readonly Locale[]): string[] {
  return all.map((l) => href(l))
}

/** Rejani Next.js keshiga qo‘llaydi. Next.js tashqarisida (CLI import, seed) kesh yo‘q — jim o‘tadi. */
export async function applyCachePlan(plan: CachePlan): Promise<void> {
  try {
    const { revalidatePath } = await import('next/cache')
    for (const p of plan.paths) revalidatePath(p)
    for (const p of plan.patterns) revalidatePath(p, 'page')
  } catch {
    // Next.js tashqarisida (CLI, seed) cache yo‘q.
  }
}
