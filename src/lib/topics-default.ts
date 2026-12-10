import type { Locale } from './i18n'
import { href } from './routes'

/**
 * Mavzular qatori uchun vaqtinchalik standart ro‘yxat (V26 dagi tartib).
 * 3-bosqichdan boshlab ro‘yxat va tartib CMSdan (Topic kolleksiyasi) olinadi.
 */
const topics: Array<{ slug: Record<Locale, string>; label: Record<Locale, string> }> = [
  { slug: { uz: 'islomiy-moliya', ru: 'islamskie-finansy', en: 'islamic-finance' }, label: { uz: 'Islomiy moliya', ru: 'Исламские финансы', en: 'Islamic finance' } },
  { slug: { uz: 'bnpl-va-nasiya', ru: 'bnpl-i-rassrochka', en: 'bnpl' }, label: { uz: 'BNPL va nasiya', ru: 'BNPL и рассрочка', en: 'BNPL and instalments' } },
  { slug: { uz: 'moliyaviy-ai', ru: 'finansovyi-ii', en: 'financial-ai' }, label: { uz: 'Moliyaviy AI', ru: 'Финансовый ИИ', en: 'Financial AI' } },
  { slug: { uz: 'raqamli-banking', ru: 'tsifrovoi-banking', en: 'digital-banking' }, label: { uz: 'Raqamli banking', ru: 'Цифровой банкинг', en: 'Digital banking' } },
]

export function defaultTopicLinks(locale: Locale, currencyLabel: string) {
  return [
    ...topics.map((t) => ({ label: t.label[locale], href: href(locale, 'topic', t.slug[locale]) })),
    { label: currencyLabel, href: href(locale, 'currency', 'usd'), activePrefix: href(locale, 'currency') },
  ]
}
