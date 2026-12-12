import type { Locale } from './i18n'

/** Hujjat sahifasi (V26 documentPage) interfeys matnlari: uz — V26 yakuniy DOM’idan aynan; qo‘shimcha qatorlar V26 uslubida. */
const uz = {
  kicker: 'puls.',
  evidence: (title: string) => `Dalil joyi: ${title} bo‘limi`,
  searchOrg: 'Shu tashkilot bo‘yicha qidirish',
  summary: 'Bu siz uchun nimani anglatadi',
  details: 'Hujjat ma’lumotlari',
  officialId: 'Rasmiy raqami',
  issuer: 'Chiqargan organ',
  status: 'Holati',
  adopted: 'Qabul qilingan',
  published: 'E’lon qilingan',
  effective: 'Kuchga kirish sanasi',
  expires: 'Amal qilish muddati',
  original: 'Rasmiy matn',
  source: 'Manba',
  affected: 'Tegishli tashkilotlar',
  amends: 'O‘zgartiradi',
  amendedBy: 'O‘zgartirilgan',
  noData: 'ma’lumot yo‘q',
  seoTitle: (title: string) => title,
}

export type DocumentDictionary = typeof uz

const ru: DocumentDictionary = {
  kicker: 'puls.',
  evidence: (title: string) => `Место в документе: раздел «${title}»`,
  searchOrg: 'Искать по этой организации',
  summary: 'Что это значит для вас',
  details: 'Сведения о документе',
  officialId: 'Официальный номер',
  issuer: 'Кем принят',
  status: 'Статус',
  adopted: 'Принят',
  published: 'Опубликован',
  effective: 'Дата вступления в силу',
  expires: 'Срок действия',
  original: 'Официальный текст',
  source: 'Источник',
  affected: 'Связанные организации',
  amends: 'Изменяет',
  amendedBy: 'Изменён',
  noData: 'нет данных',
  seoTitle: (title: string) => title,
}

const en: DocumentDictionary = {
  kicker: 'puls.',
  evidence: (title: string) => `Evidence location: “${title}” section`,
  searchOrg: 'Search this organisation',
  summary: 'What this means for you',
  details: 'Document details',
  officialId: 'Official number',
  issuer: 'Issued by',
  status: 'Status',
  adopted: 'Adopted',
  published: 'Published',
  effective: 'Effective date',
  expires: 'Expires',
  original: 'Official text',
  source: 'Source',
  affected: 'Related organisations',
  amends: 'Amends',
  amendedBy: 'Amended by',
  noData: 'no data',
  seoTitle: (title: string) => title,
}

const dictionaries: Record<Locale, DocumentDictionary> = { uz, ru, en }

export const getDocumentDictionary = (locale: Locale) => dictionaries[locale]
