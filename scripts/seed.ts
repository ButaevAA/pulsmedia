/**
 * Boshlang‘ich ma’lumotlar (idempotent): bo‘limlar, mualliflar, mavzular, sayt sozlamalari.
 * Faqat tasdiqlangan faktlar: Abdulla Butaev profilidagi qo‘shimcha ma’lumotlar bo‘sh qoldirilgan.
 * Ishga tushirish: pnpm seed
 */
import { getPayload } from 'payload'

import config from '../src/payload.config'
import { pathSegments } from '../src/lib/routes'
import { seedPages } from './seed-pages'

const payload = await getPayload({ config })
type L = { uz: string; ru: string; en: string }

async function upsert(collection: 'sections' | 'authors' | 'topics', where: Record<string, unknown>, uz: Record<string, unknown>, other: Partial<Record<'ru' | 'en', Record<string, unknown>>>) {
  const found = await payload.find({ collection, where: where as never, limit: 1, depth: 0 })
  const doc = found.docs[0]
    ? await payload.update({ collection, id: found.docs[0].id, data: uz as never, locale: 'uz' })
    : await payload.create({ collection, data: uz as never, locale: 'uz' })
  for (const [locale, data] of Object.entries(other)) await payload.update({ collection, id: doc.id, data: data as never, locale: locale as 'ru' | 'en' })
  return doc
}

const sections: Array<{ key: 'banks' | 'fintech' | 'payments' | 'economy' | 'ai'; name: L }> = [
  { key: 'banks', name: { uz: 'Banklar', ru: 'Банки', en: 'Banks' } },
  { key: 'fintech', name: { uz: 'Fintex', ru: 'Финтех', en: 'Fintech' } },
  { key: 'payments', name: { uz: 'To‘lovlar', ru: 'Платежи', en: 'Payments' } },
  { key: 'economy', name: { uz: 'Iqtisodiyot', ru: 'Экономика', en: 'Economy' } },
  { key: 'ai', name: { uz: 'Sun’iy intellekt', ru: 'Искусственный интеллект', en: 'Artificial intelligence' } },
]
for (const [i, s] of sections.entries()) {
  await upsert('sections', { key: { equals: s.key } }, { key: s.key, name: s.name.uz, order: i }, { ru: { name: s.name.ru }, en: { name: s.name.en } })
}

const founder = await upsert(
  'authors',
  { slug: { equals: 'abdulla-butaev' } },
  {
    slug: 'abdulla-butaev',
    name: 'Abdulla Butaev',
    kind: 'person',
    isFounder: true,
    jsonLdId: 'https://pulsnotes.uz/#person-abdulla-butaev',
    role: 'Bank va fintex eksperti · puls. asoschisi',
    expertise: [{ label: 'Banklar' }, { label: 'To‘lovlar' }, { label: 'Fintex' }, { label: 'Moliyaviy mahsulotlar' }],
    links: [{ label: 'LinkedIn', url: 'https://uz.linkedin.com/in/abdulla-butaev' }],
  },
  {
    // Ruscha ism yozilishi muharrir tasdig‘igacha lotincha qoladi.
    ru: { name: 'Abdulla Butaev', role: 'Эксперт по банкам и финтеху · основатель puls.' },
    en: { name: 'Abdulla Butaev', role: 'Banking and fintech expert · founder of puls.' },
  },
)
await upsert(
  'authors',
  { slug: { equals: 'puls-tahririyati' } },
  { slug: 'puls-tahririyati', name: 'Puls tahririyati', kind: 'organization', jsonLdId: 'https://pulsnotes.uz/#organization', shortBio: 'Banklar, to‘lovlar va fintex.' },
  { ru: { name: 'Редакция Puls', shortBio: 'Банки, платежи и финтех.' }, en: { name: 'Puls editorial team', shortBio: 'Banks, payments and fintech.' } },
)

// Mavzular: V26 dagilar (qatorda) + tasdiqlangan qo‘shimchalar (PLAN.md 11, 7.9).
const topics: Array<{ slug: L; name: L; bar?: boolean }> = [
  { slug: { uz: 'islomiy-moliya', ru: 'islamskie-finansy', en: 'islamic-finance' }, name: { uz: 'Islomiy moliya', ru: 'Исламские финансы', en: 'Islamic finance' }, bar: true },
  { slug: { uz: 'bnpl-va-nasiya', ru: 'bnpl-i-rassrochka', en: 'bnpl' }, name: { uz: 'BNPL va nasiya', ru: 'BNPL и рассрочка', en: 'BNPL and instalments' }, bar: true },
  { slug: { uz: 'moliyaviy-ai', ru: 'finansovyi-ii', en: 'financial-ai' }, name: { uz: 'Moliyaviy AI', ru: 'Финансовый ИИ', en: 'Financial AI' }, bar: true },
  { slug: { uz: 'raqamli-banking', ru: 'tsifrovoi-banking', en: 'digital-banking' }, name: { uz: 'Raqamli banking', ru: 'Цифровой банкинг', en: 'Digital banking' }, bar: true },
  { slug: { uz: 'kredit-va-ipoteka', ru: 'kredity-i-ipoteka', en: 'loans-and-mortgages' }, name: { uz: 'Kredit va ipoteka', ru: 'Кредиты и ипотека', en: 'Loans and mortgages' } },
  { slug: { uz: 'kriptovalyuta', ru: 'kriptovalyuta', en: 'crypto-assets' }, name: { uz: 'Kriptovalyuta va raqamli aktivlar', ru: 'Криптовалюта и цифровые активы', en: 'Crypto and digital assets' } },
  { slug: { uz: 'regulyatsiya', ru: 'regulirovanie', en: 'regulation' }, name: { uz: 'Regulyatsiya (MB qarorlari)', ru: 'Регулирование (решения ЦБ)', en: 'Regulation (CBU decisions)' } },
  { slug: { uz: 'kartalar-va-p2p', ru: 'karty-i-p2p', en: 'cards-and-p2p' }, name: { uz: 'Kartalar va P2P o‘tkazmalar', ru: 'Карты и P2P-переводы', en: 'Cards and P2P transfers' } },
  { slug: { uz: 'ipo-va-fond-bozori', ru: 'ipo-i-fondovyi-rynok', en: 'ipo-and-stock-market' }, name: { uz: 'IPO va fond bozori', ru: 'IPO и фондовый рынок', en: 'IPOs and stock market' } },
  { slug: { uz: 'firibgarlik-va-karta-xavfsizligi', ru: 'moshennichestvo-i-bezopasnost-kart', en: 'fraud-and-card-security' }, name: { uz: 'Firibgarlik va karta xavfsizligi', ru: 'Мошенничество и безопасность карт', en: 'Fraud and card security' } },
  { slug: { uz: 'pul-otkazmalari', ru: 'denezhnye-perevody', en: 'money-transfers' }, name: { uz: 'Pul o‘tkazmalari', ru: 'Денежные переводы', en: 'Money transfers' } },
  { slug: { uz: 'stavka-va-inflyatsiya', ru: 'stavka-i-inflyatsiya', en: 'rates-and-inflation' }, name: { uz: 'Stavka va inflyatsiya', ru: 'Ставка и инфляция', en: 'Rates and inflation' } },
]
for (const [i, t] of topics.entries()) {
  await upsert(
    'topics',
    { slug: { equals: t.slug.uz } },
    { slug: t.slug.uz, name: t.name.uz, order: i, inTopicsBar: !!t.bar, followable: true },
    { ru: { slug: t.slug.ru, name: t.name.ru }, en: { slug: t.slug.en, name: t.name.en } },
  )
}

await payload.updateGlobal({
  slug: 'site-settings',
  locale: 'uz',
  data: { siteName: 'puls.', tagline: 'Banklar, to‘lovlar va fintex.', founder: founder.id, organizationSameAs: [{ url: 'https://t.me/pulsnotes' }] },
})
// Sarlavha shablonlari V26 formatida ('… | puls.'); tashkilot shabloni har til o‘z matni bilan.
await payload.updateGlobal({ slug: 'site-settings', locale: 'ru', data: { tagline: 'Банки, платежи и финтех.', organizationTitleTemplate: '{name}: новости | puls.' } })
await payload.updateGlobal({ slug: 'site-settings', locale: 'en', data: { tagline: 'Banks, payments and fintech.', organizationTitleTemplate: '{name} news | puls.' } })

// Footer sahifalari (Loyiha haqida, Premium, Tahririy siyosat, Tuzatishlar, Aloqa): faqat bo‘sh bo‘lsa.
const pages = await seedPages(payload)
if (pages.length) console.log(`Sahifalar to‘ldirildi: ${pages.join(', ')}`)

console.log(`Seed tayyor: ${sections.length} bo‘lim, 2 muallif, ${topics.length} mavzu. (${Object.keys(pathSegments).length} URL bo‘lagi)`)
process.exit(0)
