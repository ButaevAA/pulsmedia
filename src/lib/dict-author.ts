import type { Locale } from './i18n'

/** Muallif sahifasi matnlari (V26 #/author/:id). O‘zbekcha matn V26 dan aynan olingan. */
const uz = {
  founderRole: 'Puls asoschisi',
  founderBio: 'Bank va fintex sohasidagi mahsulotlar, texnologiyalar va biznes modellariga ixtisoslashgan. Puls loyihasi asoschisi.',
  editorialRole: 'Tahririyat',
  editorialBio: 'Banklar, fintex va iqtisodiyotni fakt, kontekst va amaliy ta’sir bilan tushuntirish.',
  policy: 'Tahririy siyosat',
  latest: 'So‘nggi maqolalar',
  empty: 'Muallifning yangi maqolalari shu yerda jamlanadi.',
}

type AuthorDictionary = typeof uz

const ru: AuthorDictionary = {
  founderRole: 'Основатель Puls',
  founderBio: 'Специализируется на продуктах, технологиях и бизнес-моделях в банковской сфере и финтехе. Основатель проекта Puls.',
  editorialRole: 'Редакция',
  editorialBio: 'Объясняем банки, финтех и экономику через факты, контекст и практическое влияние.',
  policy: 'Редакционная политика',
  latest: 'Последние статьи',
  empty: 'Новые статьи автора будут собраны здесь.',
}

const en: AuthorDictionary = {
  founderRole: 'Founder of Puls',
  founderBio: 'Specialises in products, technology and business models in banking and fintech. Founder of Puls.',
  editorialRole: 'Editorial team',
  editorialBio: 'Explaining banks, fintech and the economy through facts, context and practical impact.',
  policy: 'Editorial policy',
  latest: 'Latest articles',
  empty: 'The author’s new articles will appear here.',
}

const dictionaries: Record<Locale, AuthorDictionary> = { uz, ru, en }

export const getAuthorDictionary = (locale: Locale) => dictionaries[locale]
