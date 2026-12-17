import type { Metadata } from 'next'

import { NotFoundPage } from '@/components/site/NotFoundPage'
import { getListing } from '@/lib/articles'
import { defaultLocale, isLocale } from '@/lib/i18n'
import { ListingPage, listingMetadata, resolveListing } from '@/views/listing'

type Params = Promise<{ lang: string; section: string; page: string }>

/**
 * Ro‘yxat sahifalari: tashqi URL /{til}/{bo‘lim}/ (1-sahifa) va ?page=N, proxy.ts ularni shu ichki
 * manzilga (/{til}/{bo‘lim}/_p/N/) rewrite qiladi. ISR: sahifa keshdan beriladi, har tashrifda
 * qayta yig‘ilmaydi. Maqola nashr qilinganda hook (lib/revalidation.ts) shu marshrutni yangilaydi;
 * CLI import (Next.js tashqarisida) uchun esa 2 daqiqalik revalidate (bosh sahifa bilan bir xil).
 * Chegaradan tashqari sahifa (?page=999) haqiqiy 404 statusi va sayt qobig‘i bilan qaytadi.
 * To‘g‘ridan-to‘g‘ri /_p/ manzillari proxy.ts da 404 ga yo‘naltiriladi.
 */
export const revalidate = 120
export const dynamicParams = true

export function generateStaticParams() {
  return []
}

function pageNumber(raw: string): number | null {
  return /^\d{1,6}$/.test(raw) && Number(raw) >= 1 ? Number(raw) : null
}

export async function generateMetadata(props: { params: Params }): Promise<Metadata> {
  const { lang, section, page } = await props.params
  const n = pageNumber(page)
  const r = n ? await resolveListing(lang, section) : null
  if (!r || !n || (r.items && n > 1)) return {}
  if (n > 1 && !(await getListing(r.locale, r.filter ?? {}, n)).docs.length) return {}
  return listingMetadata(r, n)
}

export default async function ListingPageRoute(props: { params: Params }) {
  const { lang, section, page } = await props.params
  const locale = isLocale(lang) ? lang : defaultLocale
  const n = pageNumber(page)
  const r = n ? await resolveListing(lang, section) : null
  const out = r && n && (!r.items || n === 1) ? await ListingPage({ r, page: n }) : null
  return out ?? <NotFoundPage locale={locale} />
}
