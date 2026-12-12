import type { Locale } from './i18n'
import type { ProductType } from './products'

/** Mahsulot sahifasi (V26 productPage) interfeys matnlari: uz — V26 yakuniy DOM’idan aynan. */
const uz = {
  kicker: 'puls.',
  type: 'Turi',
  termsDate: 'Shartlar sanasi',
  sourcesAndTopics: 'Manba va mavzular',
  analyses: 'Mahsulot tahlillari',
  noData: 'ma’lumot yo‘q',
  documentTag: 'Hujjat',
  sourceTag: 'Manba',
  verified: 'Tekshirilgan',
  stale: (days: number) => `${days} kundan eski: shartlar o‘zgargan bo‘lishi mumkin`,
  eligibility: 'Kimlar uchun',
  currency: 'Valyuta',
  officialPage: 'Rasmiy sahifa',
  seoTitle: (name: string, provider: string) => `${name} — ${provider}`,
  types: {
    deposit: 'Omonat',
    loan: 'Kredit',
    mortgage: 'Ipoteka',
    card: 'Karta',
    account: 'Hisob',
    transfer: 'Pul o‘tkazmasi',
    payment: 'To‘lov xizmati',
    bnpl: 'Nasiya (BNPL)',
    islamic: 'Islomiy moliya mahsuloti',
    other: 'Moliyaviy mahsulot',
  } as Record<ProductType, string>,
}

export type ProductDictionary = typeof uz

const ru: ProductDictionary = {
  kicker: 'puls.',
  type: 'Тип',
  termsDate: 'Дата условий',
  sourcesAndTopics: 'Источник и темы',
  analyses: 'Разборы продукта',
  noData: 'нет данных',
  documentTag: 'Документ',
  sourceTag: 'Источник',
  verified: 'Проверено',
  stale: (days: number) => `старше ${days} дней: условия могли измениться`,
  eligibility: 'Для кого',
  currency: 'Валюта',
  officialPage: 'Официальная страница',
  seoTitle: (name: string, provider: string) => `${name} — ${provider}`,
  types: {
    deposit: 'Вклад',
    loan: 'Кредит',
    mortgage: 'Ипотека',
    card: 'Карта',
    account: 'Счёт',
    transfer: 'Денежный перевод',
    payment: 'Платёжный сервис',
    bnpl: 'Рассрочка (BNPL)',
    islamic: 'Продукт исламского финансирования',
    other: 'Финансовый продукт',
  },
}

const en: ProductDictionary = {
  kicker: 'puls.',
  type: 'Type',
  termsDate: 'Terms as of',
  sourcesAndTopics: 'Source and topics',
  analyses: 'Product analysis',
  noData: 'no data',
  documentTag: 'Document',
  sourceTag: 'Source',
  verified: 'Verified',
  stale: (days: number) => `older than ${days} days: terms may have changed`,
  eligibility: 'Eligibility',
  currency: 'Currency',
  officialPage: 'Official page',
  seoTitle: (name: string, provider: string) => `${name} — ${provider}`,
  types: {
    deposit: 'Deposit',
    loan: 'Loan',
    mortgage: 'Mortgage',
    card: 'Card',
    account: 'Account',
    transfer: 'Money transfer',
    payment: 'Payment service',
    bnpl: 'Buy now, pay later',
    islamic: 'Islamic finance product',
    other: 'Financial product',
  },
}

const dictionaries: Record<Locale, ProductDictionary> = { uz, ru, en }

export function getProductDictionary(locale: Locale): ProductDictionary {
  return dictionaries[locale]
}

/** Mahsulot turi nomi (sahifada “Turi” bo‘sh bo‘lsa). */
export function productTypeLabel(locale: Locale, type: string | null | undefined): string {
  const types = dictionaries[locale].types as Record<string, string>
  return types[type ?? 'other'] ?? types.other
}
