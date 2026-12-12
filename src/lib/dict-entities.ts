import type { Locale } from './i18n'

/** Bilimlar bazasi: tashkilot “Profil” blokidagi qo‘shimcha kalit–qiymat qatorlari (faqat to‘ldirilganda ko‘rinadi). */
const uz = {
  legalName: 'Yuridik nomi',
  brandName: 'Brend',
  country: 'Davlat',
  license: 'Litsenziya',
  licenseIssued: (date: string) => `${date} da berilgan`,
  licenseStatus: { active: 'amalda', revoked: 'chaqirib olingan', suspended: 'to‘xtatilgan' } as Record<string, string>,
  regulator: 'Regulyator',
  owners: 'Egalari',
  asOf: (date: string) => `${date} holatiga`,
  services: 'Xizmatlar',
  operator: 'Operator',
  rails: 'Infratuzilma',
  useCases: 'Qo‘llanilishi',
  fees: 'Komissiyalar',
  feeFrom: (date: string) => `${date} dan`,
  relations: { parent: 'Bosh tashkilot', subsidiary: 'Sho‘ba tashkilotlar', partner: 'Hamkorlar', operator: 'Operator', other: 'Aloqalar' } as Record<string, string>,
  inn: 'STIR',
  swift: 'SWIFT',
  cbuCode: 'MB kodi',
  lei: 'LEI',
}

export type EntitiesDictionary = typeof uz

const ru: EntitiesDictionary = {
  legalName: 'Юридическое наименование',
  brandName: 'Бренд',
  country: 'Страна',
  license: 'Лицензия',
  licenseIssued: (date: string) => `выдана ${date}`,
  licenseStatus: { active: 'действует', revoked: 'отозвана', suspended: 'приостановлена' },
  regulator: 'Регулятор',
  owners: 'Владельцы',
  asOf: (date: string) => `на ${date}`,
  services: 'Услуги',
  operator: 'Оператор',
  rails: 'Инфраструктура',
  useCases: 'Применение',
  fees: 'Комиссии',
  feeFrom: (date: string) => `с ${date}`,
  relations: { parent: 'Материнская организация', subsidiary: 'Дочерние организации', partner: 'Партнёры', operator: 'Оператор', other: 'Связи' },
  inn: 'ИНН',
  swift: 'SWIFT',
  cbuCode: 'Код ЦБ',
  lei: 'LEI',
}

const en: EntitiesDictionary = {
  legalName: 'Legal name',
  brandName: 'Brand',
  country: 'Country',
  license: 'Licence',
  licenseIssued: (date: string) => `issued ${date}`,
  licenseStatus: { active: 'active', revoked: 'revoked', suspended: 'suspended' },
  regulator: 'Regulator',
  owners: 'Owners',
  asOf: (date: string) => `as of ${date}`,
  services: 'Services',
  operator: 'Operator',
  rails: 'Rails',
  useCases: 'Use cases',
  fees: 'Fees',
  feeFrom: (date: string) => `from ${date}`,
  relations: { parent: 'Parent organisation', subsidiary: 'Subsidiaries', partner: 'Partners', operator: 'Operator', other: 'Related organisations' },
  inn: 'Tax ID (INN)',
  swift: 'SWIFT',
  cbuCode: 'CBU code',
  lei: 'LEI',
}

const dicts: Record<Locale, EntitiesDictionary> = { uz, ru, en }
export const getEntitiesDictionary = (locale: Locale) => dicts[locale]
