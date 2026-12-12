import type { Locale } from './i18n'

/**
 * Lug‘at (glossariy) va axborot sahifalari matnlari.
 * uz: V26 dagi so‘zlar (“Atamalar”, “Manbalar”, “Ochish”) aynan; qolganlari tahririy, ru/en — tabiiy tarjima.
 */
const uz = {
  kicker: 'puls.',
  glossaryTitle: 'Lug‘at',
  glossaryDesc: 'Moliyaviy atamalarning qisqa ta’rifi va izohi.',
  termKicker: 'Atama',
  open: 'Ochish',
  glossaryEmpty: 'Bu tilda hozircha atamalar qo‘shilmagan.',
  aliases: 'Boshqa nomlar',
  example: 'Misol',
  relatedTerms: 'Atamalar',
  topics: 'Mavzular',
  relatedArticles: 'Materiallar',
  sources: 'Manbalar',
  allTerms: 'Barcha atamalar',
  termSetName: 'puls. lug‘ati',
}

export type PagesDictionary = typeof uz

const ru: PagesDictionary = {
  kicker: 'puls.',
  glossaryTitle: 'Словарь',
  glossaryDesc: 'Краткие определения и объяснения финансовых терминов.',
  termKicker: 'Термин',
  open: 'Открыть',
  glossaryEmpty: 'На этом языке термины пока не добавлены.',
  aliases: 'Другие названия',
  example: 'Пример',
  relatedTerms: 'Термины',
  topics: 'Темы',
  relatedArticles: 'Материалы',
  sources: 'Источники',
  allTerms: 'Все термины',
  termSetName: 'Словарь puls.',
}

const en: PagesDictionary = {
  kicker: 'puls.',
  glossaryTitle: 'Glossary',
  glossaryDesc: 'Short definitions and explanations of financial terms.',
  termKicker: 'Term',
  open: 'Open',
  glossaryEmpty: 'No terms have been added in this language yet.',
  aliases: 'Also known as',
  example: 'Example',
  relatedTerms: 'Terms',
  topics: 'Topics',
  relatedArticles: 'Stories',
  sources: 'Sources',
  allTerms: 'All terms',
  termSetName: 'puls. glossary',
}

const dictionaries: Record<Locale, PagesDictionary> = { uz, ru, en }
export const getPagesDictionary = (locale: Locale) => dictionaries[locale]
