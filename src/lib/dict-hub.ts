import type { HubSection } from './hub'
import type { Locale } from './i18n'

/**
 * Knowledge Hub matnlari (agents.pulsnotes.uz, PLAN.md 12.3 PR 13). V26 da hub yo‘q: matn halol —
 * hub asosiy sayt bilan bir xil faktlarni beradi va AI xizmatlari undan foydalanishiga kafolat yo‘q.
 */
type SectionText = { title: string; lead: string }

export type HubDictionary = {
  kicker: string
  tagline: string
  homeTitle: string
  homeLead: string
  navLabel: string
  sections: Record<HubSection, SectionText>
  items: string
  updated: string
  asOf: string
  noDate: string
  thin: string
  thinNote: string
  empty: string
  open: string
  mainPage: string
  api: string
  source: string
  sources: string
  website: string
  name: string
  status: string
  licence: string
  unit: string
  frequency: string
  coverage: string
  version: string
  method: string
  limitations: string
  download: string
  docType: string
  legalForce: string
  number: string
  adopted: string
  effective: string
  issuer: string
  question: string
  answer: string
  published: string
  period: string
  datasets: string
  articles: string
  products: string
  regulations: string
  all: string
  filter: string
  searchLabel: string
  searchPlaceholder: string
  searchSubmit: string
  results: string
  noResults: string
  footerMain: string
  footerApi: string
  footerLicence: string
  apiDocs: string
  freq: Record<'year' | 'quarter' | 'month', string>
  licenceStatus: Record<'active' | 'revoked' | 'suspended' | 'unknown', string>
  legalForceLabels: Record<'InForce' | 'NotInForce' | 'PartiallyInForce', string>
  statisticsMethod: string[]
  aboutParagraphs: string[]
  editorialPolicy: string
  resultTypes: Record<'article' | 'topic' | 'entity' | 'product' | 'dataset' | 'document', string>
}

const uz: HubDictionary = {
  kicker: 'Knowledge Hub',
  tagline: 'O‘zbekiston moliya bozori: tashkilotlar, ma’lumotlar va hujjatlar — manbalar bilan',
  homeTitle: 'puls. Knowledge Hub',
  homeLead: 'Banklar, fintex, to‘lovlar, Puls Data to‘plamlari va hujjatlar bo‘yicha tuzilgan ma’lumot. Faktlar asosiy sayt bilan bir xil; har yozuvda sana, manba va asosiy saytdagi sahifaga havola bor.',
  navLabel: 'Hub bo‘limlari',
  sections: {
    banks: { title: 'Banklar', lead: 'puls. bazasidagi banklar: litsenziya holati, profil yangilangan sana, rasmiy sayt va API yozuvi.' },
    fintech: { title: 'Fintex', lead: 'Fintex kompaniyalari: holat, profil sanasi, rasmiy sayt va API yozuvi.' },
    payments: { title: 'To‘lovlar', lead: 'To‘lov tizimlari va operatorlar: holat, profil sanasi, rasmiy sayt va API yozuvi.' },
    statistics: { title: 'Statistika', lead: 'Puls Data qanday yig‘iladi, tekshiriladi va litsenziyalanadi — har to‘plamning metodikasi va cheklovlari bilan.' },
    datasets: { title: 'Datasetlar', lead: 'Puls Data to‘plamlari reyestri: birlik, davriylik, qamrov, litsenziya, joriy versiya va yuklab olish havolalari.' },
    regulations: { title: 'Regulyatsiya', lead: 'Hujjatlar va regulyatsiya: turi, holati, kuchi, raqami, sanalari, chiqargan organ va rasmiy manba.' },
    'islamic-finance': { title: 'Islomiy moliya', lead: '“Islomiy moliya” mavzusiga bog‘langan materiallar, mahsulotlar va hujjatlar.' },
    research: { title: 'Tadqiqotlar', lead: 'Tadqiqot formatidagi materiallar: davr, metodika, cheklovlar va foydalanilgan datasetlar.' },
    questions: { title: 'Savollar', lead: 'Materiallar javob beradigan asosiy savollar: qisqa javob — material lidi, to‘liq javob — asosiy saytda.' },
    glossary: { title: 'Lug‘at', lead: 'Moliyaviy atamalar lug‘ati asosiy saytda.' },
    about: { title: 'Hub haqida', lead: 'Knowledge Hub nima va u asosiy saytdan nimasi bilan farq qiladi.' },
    search: { title: 'Qidiruv', lead: 'Materiallar, tashkilotlar, datasetlar va hujjatlar bo‘yicha qidiruv. Natijalar asosiy saytga olib boradi.' },
  },
  items: 'yozuv',
  updated: 'Yangilangan',
  asOf: 'Holat sanasi',
  noDate: 'sana ko‘rsatilmagan',
  thin: 'Hozircha materiallar kam',
  thinNote: 'Bu bo‘limda hali yetarli yozuv yo‘q, shuning uchun sahifa qidiruv tizimlari indeksiga qo‘yilmaydi. Mavjud yozuvlar quyida.',
  empty: 'Hozircha yozuv yo‘q.',
  open: 'Ochish',
  mainPage: 'Asosiy saytda',
  api: 'API',
  source: 'Manba',
  sources: 'manba',
  website: 'Rasmiy sayt',
  name: 'Nomi',
  status: 'Holati',
  licence: 'Litsenziya',
  unit: 'Birlik',
  frequency: 'Davriylik',
  coverage: 'Qamrov',
  version: 'Versiya',
  method: 'Metodika',
  limitations: 'Cheklovlar',
  download: 'Yuklab olish',
  docType: 'Turi',
  legalForce: 'Kuchi',
  number: 'Raqami',
  adopted: 'Qabul qilingan',
  effective: 'Kuchga kirgan',
  issuer: 'Chiqargan organ',
  question: 'Savol',
  answer: 'Qisqa javob',
  published: 'Nashr qilingan',
  period: 'Davr',
  datasets: 'Datasetlar',
  articles: 'Materiallar',
  products: 'Mahsulotlar',
  regulations: 'Hujjatlar',
  all: 'Hammasi',
  filter: 'Saralash',
  searchLabel: 'Qidiruv so‘rovi',
  searchPlaceholder: 'Masalan: bank, Uzcard, inflyatsiya',
  searchSubmit: 'Qidirish',
  results: 'Natijalar',
  noResults: 'Hech narsa topilmadi.',
  footerMain: 'puls. asosiy sayt →',
  footerApi: 'Ochiq ma’lumotlar API',
  footerLicence: 'Puls Data: CC BY 4.0',
  apiDocs: 'API hujjatlari (OpenAPI)',
  freq: { year: 'yillik', quarter: 'choraklik', month: 'oylik' },
  licenceStatus: { active: 'amalda', revoked: 'chaqirib olingan', suspended: 'to‘xtatilgan', unknown: 'noma’lum' },
  legalForceLabels: { InForce: 'kuchda', NotInForce: 'kuchda emas', PartiallyInForce: 'qisman kuchda' },
  statisticsMethod: [
    'Yig‘ish: Puls Data qiymatlari rasmiy manbalardan — Markaziy bank statistikasi, banklarning moliyaviy hisobotlari va boshqa birlamchi hujjatlardan olinadi. Har kuzatuvga manba va hujjatdagi joy (sahifa, jadval) yoziladi.',
    'Tekshirish: har to‘plam versiyalanadi; tahririyat tasdiqlagan versiya “joriy” bo‘ladi va tasdiqlangan sana ko‘rsatiladi. Ma’lum bo‘lmagan qiymat 0 bilan almashtirilmaydi — bo‘sh qoladi.',
    'Litsenziya: ochiq to‘plamlar CC BY 4.0 bilan tarqatiladi — foydalanganda puls. va to‘plam sahifasiga havola bering. CSV va JSON fayllar asosiy saytda, dasturiy kirish — Public Data API orqali.',
  ],
  aboutParagraphs: [
    'Knowledge Hub — puls. nashrining tuzilgan ma’lumotlar sahifasi: banklar, fintex va to‘lov tashkilotlari, Puls Data to‘plamlari, hujjatlar, tadqiqotlar va materiallar javob beradigan savollar bir joyda, sana va manbalar bilan.',
    'Bu yerda asosiy saytdagi bilan bir xil faktlar beriladi: ma’lumot o‘sha CMSdan, faqat nashr qilingan holda olinadi. Brauzer ham, avtomatik agent ham bir xil sahifani ko‘radi. Asosiy saytdagi sahifaning aynan nusxasi bo‘ladigan sahifalar (tashkilot profili, lug‘at) asosiy saytga yo‘naltiriladi.',
    'Tahririy qoidalar asosiy saytdagi tahririy siyosatda. Puls Data to‘plamlari CC BY 4.0 litsenziyasi bilan tarqatiladi. Dasturiy kirish uchun — faqat o‘qishga mo‘ljallangan Public Data API (OpenAPI tavsifi bilan).',
    'Hub ochiq, lekin qidiruv tizimlari yoki sun’iy intellekt xizmatlari undan foydalanishiga kafolat bermaymiz va ular bilan alohida ulanish yo‘q.',
  ],
  editorialPolicy: 'Tahririy siyosat',
  resultTypes: { article: 'Material', topic: 'Mavzu', entity: 'Tashkilot', product: 'Mahsulot', dataset: 'Dataset', document: 'Hujjat' },
}

const ru: HubDictionary = {
  kicker: 'Knowledge Hub',
  tagline: 'Финансовый рынок Узбекистана: организации, данные и документы — с источниками',
  homeTitle: 'puls. Knowledge Hub',
  homeLead: 'Структурированные данные о банках, финтехе, платежах, наборах Puls Data и документах. Факты те же, что на основном сайте; у каждой записи есть дата, источник и ссылка на страницу основного сайта.',
  navLabel: 'Разделы хаба',
  sections: {
    banks: { title: 'Банки', lead: 'Банки в базе puls.: статус лицензии, дата обновления профиля, официальный сайт и запись в API.' },
    fintech: { title: 'Финтех', lead: 'Финтех-компании: статус, дата профиля, официальный сайт и запись в API.' },
    payments: { title: 'Платежи', lead: 'Платёжные системы и операторы: статус, дата профиля, официальный сайт и запись в API.' },
    statistics: { title: 'Статистика', lead: 'Как собираются, проверяются и лицензируются данные Puls Data — с методикой и ограничениями каждого набора.' },
    datasets: { title: 'Датасеты', lead: 'Реестр наборов Puls Data: единица, периодичность, охват, лицензия, текущая версия и ссылки на скачивание.' },
    regulations: { title: 'Регулирование', lead: 'Документы и регулирование: тип, статус, юридическая сила, номер, даты, орган и официальный источник.' },
    'islamic-finance': { title: 'Исламские финансы', lead: 'Материалы, продукты и документы, связанные с темой «Исламские финансы».' },
    research: { title: 'Исследования', lead: 'Материалы в формате исследования: период, методика, ограничения и использованные датасеты.' },
    questions: { title: 'Вопросы', lead: 'Главные вопросы, на которые отвечают материалы: краткий ответ — лид материала, полный — на основном сайте.' },
    glossary: { title: 'Словарь', lead: 'Словарь финансовых терминов на основном сайте.' },
    about: { title: 'О хабе', lead: 'Что такое Knowledge Hub и чем он отличается от основного сайта.' },
    search: { title: 'Поиск', lead: 'Поиск по материалам, организациям, датасетам и документам. Результаты ведут на основной сайт.' },
  },
  items: 'записей',
  updated: 'Обновлено',
  asOf: 'Дата состояния',
  noDate: 'дата не указана',
  thin: 'Пока материалов мало',
  thinNote: 'В этом разделе пока недостаточно записей, поэтому страница не индексируется поисковыми системами. Имеющиеся записи — ниже.',
  empty: 'Пока записей нет.',
  open: 'Открыть',
  mainPage: 'На основном сайте',
  api: 'API',
  source: 'Источник',
  sources: 'источн.',
  website: 'Официальный сайт',
  name: 'Название',
  status: 'Статус',
  licence: 'Лицензия',
  unit: 'Единица',
  frequency: 'Периодичность',
  coverage: 'Охват',
  version: 'Версия',
  method: 'Методика',
  limitations: 'Ограничения',
  download: 'Скачать',
  docType: 'Тип',
  legalForce: 'Сила',
  number: 'Номер',
  adopted: 'Принят',
  effective: 'Вступил в силу',
  issuer: 'Орган',
  question: 'Вопрос',
  answer: 'Краткий ответ',
  published: 'Опубликовано',
  period: 'Период',
  datasets: 'Датасеты',
  articles: 'Материалы',
  products: 'Продукты',
  regulations: 'Документы',
  all: 'Все',
  filter: 'Фильтр',
  searchLabel: 'Поисковый запрос',
  searchPlaceholder: 'Например: банк, Uzcard, инфляция',
  searchSubmit: 'Найти',
  results: 'Результаты',
  noResults: 'Ничего не найдено.',
  footerMain: 'puls. основной сайт →',
  footerApi: 'API открытых данных',
  footerLicence: 'Puls Data: CC BY 4.0',
  apiDocs: 'Документация API (OpenAPI)',
  freq: { year: 'годовая', quarter: 'квартальная', month: 'месячная' },
  licenceStatus: { active: 'действует', revoked: 'отозвана', suspended: 'приостановлена', unknown: 'неизвестно' },
  legalForceLabels: { InForce: 'действует', NotInForce: 'не действует', PartiallyInForce: 'действует частично' },
  statisticsMethod: [
    'Сбор: значения Puls Data берутся из официальных источников — статистики Центрального банка, финансовой отчётности банков и других первичных документов. Для каждого наблюдения записываются источник и место в документе (страница, таблица).',
    'Проверка: каждый набор версионируется; версия, утверждённая редакцией, становится «текущей», и указывается дата утверждения. Неизвестное значение не заменяется нулём — оно остаётся пустым.',
    'Лицензия: открытые наборы распространяются по CC BY 4.0 — при использовании укажите puls. и ссылку на страницу набора. Файлы CSV и JSON — на основном сайте, программный доступ — через Public Data API.',
  ],
  aboutParagraphs: [
    'Knowledge Hub — страница структурированных данных издания puls.: банки, финтех и платёжные организации, наборы Puls Data, документы, исследования и вопросы, на которые отвечают материалы, — в одном месте, с датами и источниками.',
    'Здесь те же факты, что и на основном сайте: данные берутся из той же CMS и только в опубликованном виде. Браузер и автоматический агент видят одну и ту же страницу. Страницы, которые были бы точной копией страниц основного сайта (профиль организации, словарь), перенаправляются на основной сайт.',
    'Редакционные правила — в редакционной политике на основном сайте. Наборы Puls Data распространяются по лицензии CC BY 4.0. Для программного доступа есть Public Data API только для чтения (с описанием OpenAPI).',
    'Хаб открыт, но мы не гарантируем, что его используют поисковые системы или сервисы искусственного интеллекта, и отдельной интеграции с ними нет.',
  ],
  editorialPolicy: 'Редакционная политика',
  resultTypes: { article: 'Материал', topic: 'Тема', entity: 'Организация', product: 'Продукт', dataset: 'Датасет', document: 'Документ' },
}

const en: HubDictionary = {
  kicker: 'Knowledge Hub',
  tagline: 'Uzbekistan’s financial market: organizations, data and documents — with sources',
  homeTitle: 'puls. Knowledge Hub',
  homeLead: 'Structured data on banks, fintech, payments, Puls Data datasets and documents. The facts are the same as on the main site; every record has a date, a source and a link to its main-site page.',
  navLabel: 'Hub sections',
  sections: {
    banks: { title: 'Banks', lead: 'Banks in the puls. database: licence status, profile update date, official website and API record.' },
    fintech: { title: 'Fintech', lead: 'Fintech companies: status, profile date, official website and API record.' },
    payments: { title: 'Payments', lead: 'Payment systems and operators: status, profile date, official website and API record.' },
    statistics: { title: 'Statistics', lead: 'How Puls Data is collected, verified and licensed — with each dataset’s methodology and limitations.' },
    datasets: { title: 'Datasets', lead: 'The Puls Data registry: unit, frequency, coverage, licence, current version and download links.' },
    regulations: { title: 'Regulations', lead: 'Documents and regulation: type, status, legal force, number, dates, issuer and official source.' },
    'islamic-finance': { title: 'Islamic finance', lead: 'Stories, products and documents linked to the “Islamic finance” topic.' },
    research: { title: 'Research', lead: 'Research-format stories: period, methodology, limitations and the datasets used.' },
    questions: { title: 'Questions', lead: 'The main questions our stories answer: the short answer is the story’s lead, the full answer is on the main site.' },
    glossary: { title: 'Glossary', lead: 'The glossary of financial terms lives on the main site.' },
    about: { title: 'About the hub', lead: 'What the Knowledge Hub is and how it differs from the main site.' },
    search: { title: 'Search', lead: 'Search stories, organizations, datasets and documents. Results link to the main site.' },
  },
  items: 'records',
  updated: 'Updated',
  asOf: 'As of',
  noDate: 'no date given',
  thin: 'Not much here yet',
  thinNote: 'This section does not have enough records yet, so the page is not indexed by search engines. The records we have are below.',
  empty: 'No records yet.',
  open: 'Open',
  mainPage: 'On the main site',
  api: 'API',
  source: 'Source',
  sources: 'sources',
  website: 'Official website',
  name: 'Name',
  status: 'Status',
  licence: 'Licence',
  unit: 'Unit',
  frequency: 'Frequency',
  coverage: 'Coverage',
  version: 'Version',
  method: 'Methodology',
  limitations: 'Limitations',
  download: 'Download',
  docType: 'Type',
  legalForce: 'Legal force',
  number: 'Number',
  adopted: 'Adopted',
  effective: 'Effective',
  issuer: 'Issuer',
  question: 'Question',
  answer: 'Short answer',
  published: 'Published',
  period: 'Period',
  datasets: 'Datasets',
  articles: 'Stories',
  products: 'Products',
  regulations: 'Documents',
  all: 'All',
  filter: 'Filter',
  searchLabel: 'Search query',
  searchPlaceholder: 'For example: bank, Uzcard, inflation',
  searchSubmit: 'Search',
  results: 'Results',
  noResults: 'Nothing found.',
  footerMain: 'puls. main site →',
  footerApi: 'Open Data API',
  footerLicence: 'Puls Data: CC BY 4.0',
  apiDocs: 'API documentation (OpenAPI)',
  freq: { year: 'annual', quarter: 'quarterly', month: 'monthly' },
  licenceStatus: { active: 'active', revoked: 'revoked', suspended: 'suspended', unknown: 'unknown' },
  legalForceLabels: { InForce: 'in force', NotInForce: 'not in force', PartiallyInForce: 'partially in force' },
  statisticsMethod: [
    'Collection: Puls Data values come from official sources — Central Bank statistics, banks’ financial statements and other primary documents. Each observation records its source and its location in the document (page, table).',
    'Verification: every dataset is versioned; the version approved by the editors becomes “current” and its approval date is shown. An unknown value is never replaced with zero — it stays empty.',
    'Licence: open datasets are distributed under CC BY 4.0 — credit puls. and link to the dataset page. CSV and JSON files are on the main site; programmatic access is through the Public Data API.',
  ],
  aboutParagraphs: [
    'The Knowledge Hub is the structured-data page of puls.: banks, fintech and payment organizations, Puls Data datasets, documents, research and the questions our stories answer — in one place, with dates and sources.',
    'It carries the same facts as the main site: the data comes from the same CMS, published records only. A browser and an automated agent see the same page. Pages that would be an exact copy of a main-site page (organization profile, glossary) redirect to the main site.',
    'Our editorial rules are in the editorial policy on the main site. Puls Data datasets are licensed under CC BY 4.0. For programmatic access there is a read-only Public Data API (with an OpenAPI description).',
    'The hub is open, but we make no guarantee that search engines or AI services use it, and there is no dedicated integration with them.',
  ],
  editorialPolicy: 'Editorial policy',
  resultTypes: { article: 'Story', topic: 'Topic', entity: 'Organization', product: 'Product', dataset: 'Dataset', document: 'Document' },
}

const dictionaries: Record<Locale, HubDictionary> = { uz, ru, en }
export const getHubDictionary = (locale: Locale) => dictionaries[locale]
