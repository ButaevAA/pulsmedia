import type { Locale } from './i18n'

/** Mavzular ro‘yxati va mavzu dossyesi matnlari (uz — V26 dan aynan). */
const uz = {
  brandKicker: 'puls.',
  indexTitle: 'Mavzular',
  indexDesc: 'Qiziqqan sohangizni kuzating va yangiliklarni bir joyda toping.',
  panelKicker: 'Mavzu',
  open: 'Ochish',
  dossierKicker: 'Mavzu dossyesi',
  orgsLabel: 'Mavzudagi tashkilotlar',
  latestLabel: 'Mavzudagi so‘nggi material',
  latestReason: 'So‘nggi material',
  guidesTitle: 'Mavzuni tushunish',
  newsTitle: 'Yangiliklar tarixi',
  emptyTitle: 'Materiallar tayyorlanmoqda',
  emptyText: 'Mavzuga yangi materiallar qo‘shilganda shu yerda ko‘rinadi.',
  allTopics: 'Barcha mavzular',
}

export type TopicsDictionary = typeof uz

const ru: TopicsDictionary = {
  brandKicker: 'puls.',
  indexTitle: 'Темы',
  indexDesc: 'Следите за интересными вам направлениями и находите новости в одном месте.',
  panelKicker: 'Тема',
  open: 'Открыть',
  dossierKicker: 'Досье темы',
  orgsLabel: 'Организации в теме',
  latestLabel: 'Последний материал по теме',
  latestReason: 'Последний материал',
  guidesTitle: 'Разобраться в теме',
  newsTitle: 'История новостей',
  emptyTitle: 'Материалы готовятся',
  emptyText: 'Новые материалы по теме появятся здесь.',
  allTopics: 'Все темы',
}

const en: TopicsDictionary = {
  brandKicker: 'puls.',
  indexTitle: 'Topics',
  indexDesc: 'Follow the areas you care about and find the news in one place.',
  panelKicker: 'Topic',
  open: 'Open',
  dossierKicker: 'Topic dossier',
  orgsLabel: 'Organisations in this topic',
  latestLabel: 'Latest story in this topic',
  latestReason: 'Latest story',
  guidesTitle: 'Understanding the topic',
  newsTitle: 'News timeline',
  emptyTitle: 'Stories are on their way',
  emptyText: 'New stories on this topic will appear here.',
  allTopics: 'All topics',
}

const dictionaries: Record<Locale, TopicsDictionary> = { uz, ru, en }

export const getTopicsDictionary = (locale: Locale) => dictionaries[locale]
