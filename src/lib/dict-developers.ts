import type { Locale } from './i18n'

/**
 * Dasturchilar sahifasi (/uz/api/, PLAN.md 12.3 PR 11, GEO-07): Public Data API haqida statik matn.
 * V26 da bu sahifa yo‘q — InfoPage shabloni va mavjud klasslar bilan. Matn halol: API faqat o‘qish uchun,
 * sun’iy intellekt xizmatlari bilan ulanganini da’vo qilmaydi.
 */
export type DevelopersDictionary = { title: string; lead: string; seoTitle: string; seoDescription: string; paragraphs: string[] }

const uz: DevelopersDictionary = {
  title: 'Ochiq ma’lumotlar API',
  lead: 'puls. nashr qilgan materiallar, tashkilotlar, Puls Data to‘plamlari va hujjatlar uchun faqat o‘qishga mo‘ljallangan JSON API.',
  seoTitle: 'Ochiq ma’lumotlar API (/api/v1/)',
  seoDescription: 'puls. Public Data API: materiallar, tashkilotlar, Puls Data to‘plamlari, hujjatlar va qidiruv — faqat nashr qilingan ma’lumot, JSON, CC BY 4.0.',
  paragraphs: [
    'API manzili — https://pulsnotes.uz/api/v1/. U faqat o‘qish uchun: GET va OPTIONS so‘rovlari qabul qilinadi, boshqa metodlar 405 xatosini qaytaradi. Faqat saytda nashr qilingan ma’lumot beriladi: qoralamalar, tahririyat ichki yozuvlari va foydalanuvchi ma’lumotlari API orqali chiqmaydi.',
    'Bo‘limlar: /articles/ (materiallar), /entities/ (banklar, to‘lov tizimlari, fintex va regulyatorlar), /datasets/ va /datasets/{id}/observations/ (Puls Data), /regulations/ (hujjatlar va regulyatsiya), /search/ (qidiruv). Til lang=uz|ru|en parametri bilan tanlanadi; sahifalash page va limit (eng ko‘pi 100) bilan. Har yozuvda barqaror ID, canonical_url, updated_at va manba havolalari bor; sanalar ISO 8601 formatida, birlik va valyuta aniq ko‘rsatiladi.',
    'Puls Data to‘plamlari CC BY 4.0 litsenziyasi bilan tarqatiladi: foydalanganda puls. va to‘plam sahifasiga havola ko‘rsating. Kvota — bitta IP manzildan daqiqasiga 120 so‘rov (X-RateLimit-* sarlavhalari; oshib ketsa 429 va Retry-After). Javoblar qisqa muddat keshlanadi.',
    'Versiyalash: /api/v1/ da faqat qo‘shimcha (buzmaydigan) o‘zgarishlar bo‘ladi; mos kelmaydigan o‘zgarish yangi /api/v2/ prefiksi bilan chiqadi. To‘liq tavsif — OpenAPI 3.1: https://pulsnotes.uz/api/v1/openapi.json. API ochiq; uni qidiruv tizimlari yoki sun’iy intellekt xizmatlari ishlatishiga kafolat bermaymiz va ular bilan alohida ulanish yo‘q.',
    'Knowledge Hub — https://agents.pulsnotes.uz/uz/: shu ma’lumotlarning o‘qish uchun qulay ko‘rinishi (banklar, fintex, to‘lovlar, datasetlar, hujjatlar, savollar), sanalar, manbalar va asosiy saytga havolalar bilan. Faktlar asosiy sayt bilan bir xil.',
  ],
}

const ru: DevelopersDictionary = {
  title: 'API открытых данных',
  lead: 'JSON API только для чтения: опубликованные материалы puls., организации, наборы Puls Data и документы.',
  seoTitle: 'API открытых данных (/api/v1/)',
  seoDescription: 'puls. Public Data API: материалы, организации, наборы Puls Data, документы и поиск — только опубликованные данные, JSON, CC BY 4.0.',
  paragraphs: [
    'Адрес API — https://pulsnotes.uz/api/v1/. API только для чтения: принимаются запросы GET и OPTIONS, остальные методы возвращают ошибку 405. Отдаются только опубликованные на сайте данные: черновики, внутренние записи редакции и данные пользователей через API не передаются.',
    'Разделы: /articles/ (материалы), /entities/ (банки, платёжные системы, финтех и регуляторы), /datasets/ и /datasets/{id}/observations/ (Puls Data), /regulations/ (документы и регулирование), /search/ (поиск). Язык задаётся параметром lang=uz|ru|en, постраничный вывод — page и limit (не больше 100). У каждой записи есть стабильный ID, canonical_url, updated_at и ссылки на источники; даты в формате ISO 8601, единицы и валюта указаны явно.',
    'Наборы Puls Data распространяются по лицензии CC BY 4.0: при использовании укажите puls. и ссылку на страницу набора. Квота — 120 запросов в минуту с одного IP-адреса (заголовки X-RateLimit-*; при превышении — 429 и Retry-After). Ответы кэшируются на короткое время.',
    'Версии: в /api/v1/ вносятся только совместимые дополнения; несовместимые изменения выйдут с новым префиксом /api/v2/. Полное описание — OpenAPI 3.1: https://pulsnotes.uz/api/v1/openapi.json. API открыт, но мы не гарантируем, что его используют поисковые системы или сервисы искусственного интеллекта, и отдельной интеграции с ними нет.',
    'Knowledge Hub — https://agents.pulsnotes.uz/ru/: те же данные в удобном для чтения виде (банки, финтех, платежи, датасеты, документы, вопросы) с датами, источниками и ссылками на основной сайт. Факты те же, что на основном сайте.',
  ],
}

const en: DevelopersDictionary = {
  title: 'Open Data API',
  lead: 'A read-only JSON API for puls. published stories, organizations, Puls Data datasets and documents.',
  seoTitle: 'Open Data API (/api/v1/)',
  seoDescription: 'puls. Public Data API: stories, organizations, Puls Data datasets, regulations and search — published data only, JSON, CC BY 4.0.',
  paragraphs: [
    'The API lives at https://pulsnotes.uz/api/v1/. It is read-only: GET and OPTIONS requests are accepted and any other method returns a 405 error. Only data published on the site is served: drafts, internal editorial records and user data are never exposed through the API.',
    'Endpoints: /articles/ (stories), /entities/ (banks, payment systems, fintech and regulators), /datasets/ and /datasets/{id}/observations/ (Puls Data), /regulations/ (documents and regulation), /search/ (search). Choose the language with lang=uz|ru|en and paginate with page and limit (at most 100). Every item has a stable ID, canonical_url, updated_at and source links; dates are ISO 8601 and units and currency are explicit.',
    'Puls Data datasets are licensed under CC BY 4.0: credit puls. and link to the dataset page when you use them. The quota is 120 requests per minute per IP address (X-RateLimit-* headers; 429 with Retry-After when exceeded). Responses are cached for a short time.',
    'Versioning: /api/v1/ only receives additive, non-breaking changes; breaking changes will ship under a new /api/v2/ prefix. The full description is OpenAPI 3.1: https://pulsnotes.uz/api/v1/openapi.json. The API is open, but we make no guarantee that search engines or AI services use it, and there is no dedicated integration with them.',
    'Knowledge Hub — https://agents.pulsnotes.uz/en/: the same data in a readable form (banks, fintech, payments, datasets, documents, questions) with dates, sources and links to the main site. The facts are the same as on the main site.',
  ],
}

/** curl misollari (barcha tillarda bir xil). */
export const DEVELOPER_EXAMPLES = [
  'curl -s "https://pulsnotes.uz/api/v1/articles/?lang=en&section=banks&limit=5"',
  'curl -s "https://pulsnotes.uz/api/v1/entities/?q=Uzcard"',
  'curl -s "https://pulsnotes.uz/api/v1/datasets/bank-assets/observations/?from=2024&limit=10"',
  'curl -s "https://pulsnotes.uz/api/v1/search/?lang=en&q=payments&type=article"',
  'curl -s -H "Accept: text/markdown" "$(curl -s "https://pulsnotes.uz/api/v1/articles/?limit=1" | jq -r ".data[0].markdown_url")"',
  'curl -s "https://pulsnotes.uz/api/v1/openapi.json"',
]

const dictionaries: Record<Locale, DevelopersDictionary> = { uz, ru, en }
export const getDevelopersDictionary = (locale: Locale) => dictionaries[locale]
