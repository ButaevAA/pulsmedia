import type { Locale } from './i18n'

/** Ro‘yxat sahifalari: yangiliklar lentasi va muharrir tanlovi (V26 #/news, #/editors). */
const uz = {
  newsTitle: 'So‘nggi yangiliklar',
  newsDesc: 'Banklar, to‘lovlar va fintex bo‘yicha so‘nggi yangiliklar.',
  editorsTitle: 'Muharrir tanlovi',
  editorsDesc: 'Tahririyat saralagan materiallar.',
}

export type ListingDictionary = typeof uz

const ru: ListingDictionary = {
  newsTitle: 'Последние новости',
  newsDesc: 'Последние новости о банках, платежах и финтехе.',
  editorsTitle: 'Выбор редакции',
  editorsDesc: 'Материалы, отобранные редакцией.',
}

const en: ListingDictionary = {
  newsTitle: 'Latest news',
  newsDesc: 'The latest news on banking, payments and fintech.',
  editorsTitle: 'Editors’ picks',
  editorsDesc: 'Stories selected by our editors.',
}

const dictionaries: Record<Locale, ListingDictionary> = { uz, ru, en }
export const getListingDictionary = (locale: Locale) => dictionaries[locale]
