/**
 * Footer sahifalari matni (Loyiha haqida, Premium, Tahririy siyosat, Tuzatishlar, Aloqa) — uch tilda.
 *
 * Faqat BO‘SH sahifani to‘ldiradi: sarlavha uch tilning birortasida ham kiritilmagan bo‘lsa. Muharrir CMSda
 * yozgan matn hech qachon ustidan yozilmaydi (massiv qatorlari tillar orasida umumiy, shuning uchun
 * qisman to‘ldirilgan sahifaga tegilmaydi). Matnda soxta fakt, raqam yoki ishlamaydigan servis yo‘q:
 * Premium ochiq aytadi — to‘lov va obuna ulanmagan, barcha materiallar bepul.
 *
 * Ishga tushirish: pnpm seed:pages (lokal) yoki production’da `node seed-pages.mjs` (docs/DEPLOY.md).
 * `pnpm seed` ham shuni chaqiradi.
 */
import type { Payload } from 'payload'

type Loc = 'uz' | 'ru' | 'en'
type Tree = { [k: string]: unknown }
const LOCALES: Loc[] = ['uz', 'ru', 'en']
const p = (texts: string[]) => texts.map((text) => ({ text }))

/** uz yozilgandan keyin ru/en massiv qatorlari o‘sha ID’lar bilan yoziladi (seed-v26-fixtures.ts bilan bir xil). */
function withIds(base: unknown, next: unknown): unknown {
  if (Array.isArray(next)) return next.map((row, i) => withIds((base as unknown[] | undefined)?.[i], row))
  if (next && typeof next === 'object') {
    const out: Tree = {}
    const b = (base ?? {}) as Tree
    if (b.id) out.id = b.id
    for (const [k, v] of Object.entries(next as Tree)) out[k] = withIds(b[k], v)
    return out
  }
  return next
}

/* ───────────── Matnlar ───────────── */

export const ABOUT: Record<Loc, Tree> = {
  uz: {
    title: 'Puls haqida',
    lead: 'Banklar, to‘lovlar va fintex haqida uch tilli raqamli nashr.',
    showFounder: true,
    paragraphs: p([
      'Puls (pulsnotes.uz) O‘zbekiston auditoriyasi uchun banklar, to‘lov tizimlari, fintex, iqtisodiyot va moliyadagi sun’iy intellekt haqida yozadi. Materiallar o‘zbek, rus va ingliz tillarida chiqadi.',
      'Har bir materialdagi asosiy da’vo asl manbaga — rasmiy e’lon, hujjat yoki hisobotga — havola bilan bog‘lanadi. Voqea nimani anglatishini tushuntiramiz, manba ochiqlamagan ma’lumotni esa ochiq aytamiz.',
      'Materiallar “Puls tahririyati” yoki muallif nomi bilan chiqadi. Qanday ishlashimiz “Tahririy siyosat” sahifasida, kiritilgan tuzatishlar “Tuzatishlar” sahifasida yoziladi.',
      'Puls’ni Telegram’da kuzatish mumkin: @pulsnotes.',
    ]),
    seoTitle: 'Puls haqida: banklar, to‘lovlar va fintex',
    seoDescription: 'Puls — O‘zbekiston auditoriyasi uchun banklar, to‘lovlar, fintex va iqtisodiyot haqidagi uch tilli raqamli nashr. Asoschi — Abdulla Butaev.',
  },
  ru: {
    title: 'О Puls',
    lead: 'Трёхъязычное цифровое издание о банках, платежах и финтехе.',
    showFounder: true,
    paragraphs: p([
      'Puls (pulsnotes.uz) пишет для аудитории Узбекистана о банках, платёжных системах, финтехе, экономике и искусственном интеллекте в финансах. Материалы выходят на узбекском, русском и английском языках.',
      'Главное утверждение каждого материала связано ссылкой с первоисточником — официальным сообщением, документом или отчётом. Мы объясняем, что означает событие, и прямо говорим, какие данные источник не раскрыл.',
      'Материалы выходят от имени «Редакции Puls» или под именем автора. Как мы работаем, описано на странице «Редакционная политика», внесённые исправления — на странице «Исправления».',
      'Следить за Puls можно в Telegram: @pulsnotes.',
    ]),
    seoTitle: 'О Puls: банки, платежи и финтех',
    seoDescription: 'Puls — трёхъязычное цифровое издание о банках, платежах, финтехе и экономике для аудитории Узбекистана. Основатель — Абдулла Бутаев.',
  },
  en: {
    title: 'About Puls',
    lead: 'A trilingual digital publication about banks, payments and fintech.',
    showFounder: true,
    paragraphs: p([
      'Puls (pulsnotes.uz) covers banks, payment systems, fintech, the economy and artificial intelligence in finance for readers in Uzbekistan. Stories are published in Uzbek, Russian and English.',
      'The main claim in every story is linked to its original source: an official announcement, a document or a report. We explain what an event means and say plainly what the source did not disclose.',
      'Stories are published under the “Puls editorial team” byline or the author’s name. How we work is set out on the “Editorial policy” page; corrections are listed on the “Corrections” page.',
      'Follow Puls on Telegram: @pulsnotes.',
    ]),
    seoTitle: 'About Puls: banks, payments and fintech',
    seoDescription: 'Puls is a trilingual digital publication about banks, payments, fintech and the economy for readers in Uzbekistan. Founded by Abdulla Butaev.',
  },
}

/** To‘lov va obuna ulanmagan: paketlar, narxlar va “premium” materiallar ko‘rsatilmaydi (taklif hali yo‘q). */
export const PREMIUM: Record<Loc, Tree> = {
  uz: {
    title: 'Qarorlar uchun chuqurroq kontekst.',
    lead: 'Puls Premium hali ishga tushmagan: to‘lov va obuna ulanmagan. Saytdagi barcha materiallar hozir bepul ochiq.',
    plansTitle: 'Puls Premium',
    plansLead: 'Paketlar, narx va ishga tushish sanasi hali belgilanmagan. Ochilishi haqida @pulsnotes kanalida xabar beramiz.',
    seoTitle: 'Puls Premium',
    seoDescription: 'Puls Premium hali ishga tushmagan: to‘lov va obuna ulanmagan, saytdagi barcha materiallar bepul ochiq.',
  },
  ru: {
    title: 'Больше контекста для решений.',
    lead: 'Puls Premium ещё не запущен: оплата и подписка не подключены. Все материалы на сайте сейчас открыты бесплатно.',
    plansTitle: 'Puls Premium',
    plansLead: 'Пакеты, цена и дата запуска пока не определены. О запуске сообщим в канале @pulsnotes.',
    seoTitle: 'Puls Premium',
    seoDescription: 'Puls Premium ещё не запущен: оплата и подписка не подключены, все материалы на сайте открыты бесплатно.',
  },
  en: {
    title: 'Deeper context for decisions.',
    lead: 'Puls Premium has not launched yet: payments and subscriptions are not connected. Every story on the site is currently free to read.',
    plansTitle: 'Puls Premium',
    plansLead: 'Plans, pricing and a launch date have not been set yet. We will announce the launch on @pulsnotes.',
    seoTitle: 'Puls Premium',
    seoDescription: 'Puls Premium has not launched yet: payments and subscriptions are not connected, and every story on the site is free to read.',
  },
}

export const INFO: Record<Loc, Record<'policy' | 'corrections' | 'contact', Tree>> = {
  uz: {
    policy: {
      title: 'Tahririy siyosat',
      lead: 'Fakt, tomon bayonoti, tahririy hisob va muallif fikri bir-biridan ajratiladi.',
      paragraphs: p([
        'Manbalar. Muhim da’volar asl manba — rasmiy e’lon, hujjat, hisobot yoki tashkilot bayonoti — bilan tekshiriladi va materialda havola bilan ko‘rsatiladi. Raqamlar davri, birligi va manbasi bilan beriladi.',
        'Ajratish. Fakt, tomonlarning bayonoti, tahririyat hisob-kitobi va muallif fikri alohida ko‘rsatiladi. Manba ochiqlamagan ma’lumot taxmin bilan to‘ldirilmaydi: material nima noma’lum qolganini ham aytadi.',
        'Mualliflik va sanalar. Har material muallif yoki “Puls tahririyati” nomi bilan va nashr sanasi bilan chiqadi. Mazmunli yangilanish bo‘lsa, yangilanish sanasi alohida ko‘rsatiladi.',
        'Tuzatishlar. Xato aniqlansa, material tuzatiladi va nima o‘zgargani materialning o‘zida hamda “Tuzatishlar” sahifasida qayd etiladi.',
        'Suratlar. Muqova suratining manbasi ko‘rsatiladi; sun’iy intellekt yordamida yaratilgan illyustratsiyalar alohida belgilanadi.',
        'Hamkorlik materiallari alohida belgilanadi. Puls materiallari axborot va tahlil uchun; ular investitsiya yoki moliyaviy maslahat emas.',
      ]),
      seoTitle: 'Tahririy siyosat',
      seoDescription: 'Puls qanday ishlaydi: manbalarni tekshirish, fakt va fikrni ajratish, mualliflik, tuzatishlar va suratlar qoidalari.',
    },
    corrections: {
      title: 'Tuzatishlar va aniqlashtirishlar',
      lead: 'Nima o‘zgargani va qaysi materialga tegishli ekani ochiq qayd etiladi.',
      itemLabel: 'aniqlashtirish',
      emptyText: 'Hozircha tuzatish kiritilgan material yo‘q. Nashr qilingan material tuzatilsa, shu yerda unga havola, tuzatish sanasi va nima o‘zgargani ko‘rsatiladi.',
      seoTitle: 'Tuzatishlar va aniqlashtirishlar',
      seoDescription: 'Puls materiallariga kiritilgan tuzatish va aniqlashtirishlar: qaysi material, qachon va nima o‘zgargani.',
    },
    contact: {
      title: 'Aloqa',
      lead: 'Puls bilan Telegram orqali bog‘laning: @pulsnotes.',
      paragraphs: p([
        'Xato yoki noaniqlik topsangiz, qaysi material va qaysi joy ekanini yozing: tekshirib, kerak bo‘lsa tuzatamiz va “Tuzatishlar” sahifasida qayd etamiz. Hamkorlik va reklama bo‘yicha savollar ham shu kanal orqali.',
        'Asoschi Abdulla Butaev bilan LinkedIn orqali ham bog‘lanish mumkin: uz.linkedin.com/in/abdulla-butaev.',
      ]),
      seoTitle: 'Aloqa',
      seoDescription: 'Puls bilan bog‘lanish: Telegram @pulsnotes. Xato haqida xabar berish, hamkorlik va reklama savollari.',
    },
  },
  ru: {
    policy: {
      title: 'Редакционная политика',
      lead: 'Факты, заявления сторон, редакционные расчёты и мнение автора разделяются.',
      paragraphs: p([
        'Источники. Важные утверждения проверяются по первоисточнику — официальному сообщению, документу, отчёту или заявлению организации — и даются в материале со ссылкой. Цифры приводятся с периодом, единицей измерения и источником.',
        'Разделение. Факты, заявления сторон, расчёты редакции и мнение автора показываются отдельно. Данные, которые источник не раскрыл, не заполняются догадками: материал прямо говорит, что осталось неизвестным.',
        'Авторство и даты. Каждый материал выходит под именем автора или «Редакции Puls» и с датой публикации. При содержательном обновлении дата обновления указывается отдельно.',
        'Исправления. Если найдена ошибка, материал исправляется, а суть изменения фиксируется в самом материале и на странице «Исправления».',
        'Изображения. Для обложки указывается источник; иллюстрации, созданные с помощью искусственного интеллекта, отмечаются отдельно.',
        'Партнёрские материалы маркируются отдельно. Материалы Puls носят информационный и аналитический характер и не являются инвестиционной или финансовой консультацией.',
      ]),
      seoTitle: 'Редакционная политика',
      seoDescription: 'Как работает Puls: проверка источников, разделение фактов и мнений, авторство, исправления и правила для изображений.',
    },
    corrections: {
      title: 'Исправления и уточнения',
      lead: 'Мы открыто фиксируем, что изменилось и к какому материалу это относится.',
      itemLabel: 'уточнение',
      emptyText: 'Пока исправленных материалов нет. Если опубликованный материал будет исправлен, здесь появятся ссылка на него, дата исправления и что именно изменилось.',
      seoTitle: 'Исправления и уточнения',
      seoDescription: 'Исправления и уточнения в материалах Puls: какой материал, когда и что изменилось.',
    },
    contact: {
      title: 'Контакты',
      lead: 'Связаться с Puls можно в Telegram: @pulsnotes.',
      paragraphs: p([
        'Если вы нашли ошибку или неточность, напишите, о каком материале и каком месте идёт речь: мы проверим, при необходимости исправим и отметим это на странице «Исправления». Вопросы о сотрудничестве и рекламе — через тот же канал.',
        'С основателем Абдуллой Бутаевым можно также связаться в LinkedIn: uz.linkedin.com/in/abdulla-butaev.',
      ]),
      seoTitle: 'Контакты',
      seoDescription: 'Как связаться с Puls: Telegram @pulsnotes. Сообщить об ошибке, вопросы о сотрудничестве и рекламе.',
    },
  },
  en: {
    policy: {
      title: 'Editorial policy',
      lead: 'Facts, statements by the parties, editorial calculations and the author’s opinion are kept separate.',
      paragraphs: p([
        'Sources. Key claims are checked against the original source (an official announcement, document, report or statement by the organisation) and linked in the story. Figures are given with their period, unit and source.',
        'Separation. Facts, statements by the parties, editorial calculations and the author’s opinion are shown separately. Information the source did not disclose is not filled in with guesses: the story says what remains unknown.',
        'Bylines and dates. Every story carries the author’s name or the “Puls editorial team” byline and a publication date. When a story is substantively updated, the update date is shown separately.',
        'Corrections. When an error is found, the story is corrected and what changed is recorded in the story itself and on the “Corrections” page.',
        'Images. The source of each cover image is credited; illustrations created with artificial intelligence are labelled as such.',
        'Partner content is labelled separately. Puls stories are for information and analysis; they are not investment or financial advice.',
      ]),
      seoTitle: 'Editorial policy',
      seoDescription: 'How Puls works: checking sources, separating fact from opinion, bylines, corrections and rules for images.',
    },
    corrections: {
      title: 'Corrections and clarifications',
      lead: 'We record openly what changed and which story it applies to.',
      itemLabel: 'clarification',
      emptyText: 'No stories have been corrected yet. When a published story is corrected, this page will list a link to it, the date of the correction and what changed.',
      seoTitle: 'Corrections and clarifications',
      seoDescription: 'Corrections and clarifications to Puls stories: which story, when and what changed.',
    },
    contact: {
      title: 'Contact',
      lead: 'Reach Puls on Telegram: @pulsnotes.',
      paragraphs: p([
        'If you spot an error or inaccuracy, tell us which story and which passage: we will check it, correct it if needed and record it on the “Corrections” page. Questions about partnerships and advertising go through the same channel.',
        'You can also contact the founder, Abdulla Butaev, on LinkedIn: uz.linkedin.com/in/abdulla-butaev.',
      ]),
      seoTitle: 'Contact',
      seoDescription: 'How to contact Puls: Telegram @pulsnotes. Report an error, ask about partnerships or advertising.',
    },
  },
}

/* ───────────── Yozish ───────────── */

type Slug = 'about-page' | 'premium-page' | 'info-pages'

async function titles(payload: Payload, slug: Slug, pick: (doc: Tree) => unknown) {
  return Promise.all(LOCALES.map(async (locale) => pick((await payload.findGlobal({ slug, locale, fallbackLocale: false, depth: 0 })) as unknown as Tree)))
}

/** Global (yoki uning bitta tabi) uch tilda ham bo‘sh bo‘lsa — to‘ldiradi. Qaytaradi: to‘ldirildimi. */
async function fillIfEmpty(payload: Payload, slug: Slug, byLocale: Record<Loc, Tree>, pick: (doc: Tree) => unknown, wrap: (data: Tree) => Tree = (d) => d) {
  const existing = await titles(payload, slug, pick)
  if (existing.some(Boolean)) return false
  await payload.updateGlobal({ slug, locale: 'uz', data: wrap(byLocale.uz) as never })
  const base = (await payload.findGlobal({ slug, locale: 'uz', depth: 0 })) as unknown as Tree
  for (const locale of ['ru', 'en'] as const) {
    await payload.updateGlobal({ slug, locale, data: withIds(base, wrap(byLocale[locale])) as never })
  }
  return true
}

export async function seedPages(payload: Payload): Promise<string[]> {
  const done: string[] = []
  if (await fillIfEmpty(payload, 'about-page', ABOUT, (d) => d.title)) done.push('about')
  if (await fillIfEmpty(payload, 'premium-page', PREMIUM, (d) => d.title)) done.push('premium')
  for (const tab of ['policy', 'corrections', 'contact'] as const) {
    const byLocale = Object.fromEntries(LOCALES.map((l) => [l, INFO[l][tab]])) as Record<Loc, Tree>
    if (await fillIfEmpty(payload, 'info-pages', byLocale, (d) => (d[tab] as Tree | undefined)?.title, (data) => ({ [tab]: data }))) done.push(tab)
  }
  return done
}
