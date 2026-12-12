import type { Locale } from './i18n'

/** SEO matnlari (ko‘rinmaydi: meta description). uz — V26 setMeta’dan. */
const dict = {
  uz: { homeDescription: 'Banklar, to‘lovlar va fintex. Yangiliklar, tahlil va sharhlar.' },
  ru: { homeDescription: 'Банки, платежи и финтех. Новости, аналитика и обзоры.' },
  en: { homeDescription: 'Banks, payments and fintech. News, analysis and commentary.' },
} satisfies Record<Locale, { homeDescription: string }>

export const getSeoDictionary = (locale: Locale) => dict[locale]
