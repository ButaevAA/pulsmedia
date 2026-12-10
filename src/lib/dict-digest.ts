import type { Locale } from './i18n'
import type { DigestKind } from './routes'

/** Dayjest sahifalari (V26 #/digest/*, #/digest-archive): uz — V26 dan so‘zma-so‘z. */
const uz = {
  kinds: { morning: 'Tongi Puls', evening: 'Kechki Puls' } as Record<DigestKind, string>,
  editionDesc: 'Sanaga bog‘langan mustaqil nashr va qisqa kontekst.',
  archiveLink: 'Dayjest arxivi',
  tabsLabel: 'Dayjest turi',
  dateLabel: 'Nashr sanasi',
  open: 'Nashrni ochish',
  items: (n: number) => `${n} band`,
  audioTitle: 'Audio dayjest',
  audioHint: 'Aynan tanlangan nashr o‘qiladi',
  listen: 'Tinglash',
  stop: 'To‘xtatish',
  audioUnsupported: 'Bu brauzerda matnni ovoz orqali o‘qish mavjud emas.',
  audioPaused: 'Audio pauzada. Yana bosing — davom etadi.',
  audioResumed: 'Audio davom etmoqda.',
  audioPlaying: 'O‘qilmoqda · qayta bosish pauza qiladi',
  audioStarted: 'Qurilmadagi ovoz orqali o‘qilmoqda.',
  audioEnded: 'Audio yakunlandi',
  audioStopped: 'Audio to‘xtatildi',
  audioError: 'Ovoz xizmati ishlamadi. Matnni o‘qish rejimi mavjud.',
  fullMaterial: 'To‘liq material',
  topicDossier: 'Mavzu dossyesi',
  copyEdition: 'Nashr havolasini nusxalash',
  copiedEdition: 'Nashr havolasi nusxalandi.',
  emptyTitle: 'Bu sanada nashr mavjud emas',
  emptyRange: (from: string, to: string) => `Arxivda ${from} – ${to} oralig‘idagi Tongi va Kechki Puls nashrlari bor.`,
  emptyNone: 'Arxivda hali nashr yo‘q.',
  toArchive: 'Arxivga o‘tish',
  archiveTitle: 'Puls dayjestlari arxivi',
  archiveDesc: (days: number, editions: number) => `${cap(uzCount(days))} kun, ${uzCount(editions, true)} mustaqil nashr. Har birining tarkibi va sanasi alohida.`,
  kindLabel: 'Nashr turi',
  all: 'Barchasi',
  date: 'Sana',
  filter: 'Filtrlash',
  clear: 'Tozalash',
  rowTag: 'nashri',
  archiveEmptyTitle: 'Nashr topilmadi',
  archiveEmptyText: 'Sana yoki nashr turi filtrini o‘zgartiring.',
  allEditions: 'Barcha nashrlar',
  speechLang: 'uz-UZ',
}

export type DigestDictionary = typeof uz

const UZ_NUMBERS = ['nol', 'bir', 'ikki', 'uch', 'to‘rt', 'besh', 'olti', 'yetti', 'sakkiz', 'to‘qqiz', 'o‘n']

/** “Uch”, “oltita” (V26 matnidagi kabi); 10 dan katta sonlar raqam bilan. */
function uzCount(n: number, ta = false): string {
  const word = n <= 10 ? UZ_NUMBERS[n]! : String(n)
  return ta ? (n <= 10 ? `${word}ta` : `${word} ta`) : word
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const ruPlural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

const ru: DigestDictionary = {
  kinds: { morning: 'Утренний Puls', evening: 'Вечерний Puls' },
  editionDesc: 'Самостоятельный выпуск на конкретную дату и краткий контекст.',
  archiveLink: 'Архив дайджестов',
  tabsLabel: 'Тип дайджеста',
  dateLabel: 'Дата выпуска',
  open: 'Открыть выпуск',
  items: (n) => `${n} ${ruPlural(n, 'пункт', 'пункта', 'пунктов')}`,
  audioTitle: 'Аудиодайджест',
  audioHint: 'Читается именно выбранный выпуск',
  listen: 'Слушать',
  stop: 'Остановить',
  audioUnsupported: 'В этом браузере нет озвучивания текста.',
  audioPaused: 'Аудио на паузе. Нажмите ещё раз, чтобы продолжить.',
  audioResumed: 'Аудио продолжается.',
  audioPlaying: 'Читается · повторное нажатие ставит на паузу',
  audioStarted: 'Читается голосом устройства.',
  audioEnded: 'Аудио завершено',
  audioStopped: 'Аудио остановлено',
  audioError: 'Озвучивание не сработало. Текст можно прочитать на странице.',
  fullMaterial: 'Полный материал',
  topicDossier: 'Досье темы',
  copyEdition: 'Скопировать ссылку на выпуск',
  copiedEdition: 'Ссылка на выпуск скопирована.',
  emptyTitle: 'На эту дату выпуска нет',
  emptyRange: (from, to) => `В архиве есть выпуски Утреннего и Вечернего Puls за период ${from} – ${to}.`,
  emptyNone: 'В архиве пока нет выпусков.',
  toArchive: 'Перейти в архив',
  archiveTitle: 'Архив дайджестов Puls',
  archiveDesc: (days, editions) =>
    `${days} ${ruPlural(days, 'день', 'дня', 'дней')}, ${editions} ${ruPlural(editions, 'самостоятельный выпуск', 'самостоятельных выпуска', 'самостоятельных выпусков')}. У каждого свой состав и дата.`,
  kindLabel: 'Тип выпуска',
  all: 'Все',
  date: 'Дата',
  filter: 'Фильтровать',
  clear: 'Сбросить',
  rowTag: 'выпуск',
  archiveEmptyTitle: 'Выпуски не найдены',
  archiveEmptyText: 'Измените фильтр даты или типа выпуска.',
  allEditions: 'Все выпуски',
  speechLang: 'ru-RU',
}

const en: DigestDictionary = {
  kinds: { morning: 'Morning Puls', evening: 'Evening Puls' },
  editionDesc: 'A standalone edition tied to its date, with short context.',
  archiveLink: 'Digest archive',
  tabsLabel: 'Digest type',
  dateLabel: 'Edition date',
  open: 'Open edition',
  items: (n) => `${n} ${n === 1 ? 'item' : 'items'}`,
  audioTitle: 'Audio digest',
  audioHint: 'Reads exactly the selected edition',
  listen: 'Listen',
  stop: 'Stop',
  audioUnsupported: 'Text-to-speech is not available in this browser.',
  audioPaused: 'Audio paused. Press again to continue.',
  audioResumed: 'Audio resumed.',
  audioPlaying: 'Reading · press again to pause',
  audioStarted: 'Reading with your device’s voice.',
  audioEnded: 'Audio finished',
  audioStopped: 'Audio stopped',
  audioError: 'Speech did not work. You can read the text on the page.',
  fullMaterial: 'Full story',
  topicDossier: 'Topic dossier',
  copyEdition: 'Copy edition link',
  copiedEdition: 'Edition link copied.',
  emptyTitle: 'No edition on this date',
  emptyRange: (from, to) => `The archive has Morning and Evening Puls editions from ${from} to ${to}.`,
  emptyNone: 'The archive has no editions yet.',
  toArchive: 'Go to archive',
  archiveTitle: 'Puls digest archive',
  archiveDesc: (days, editions) => `${days} ${days === 1 ? 'day' : 'days'}, ${editions} standalone ${editions === 1 ? 'edition' : 'editions'}. Each with its own contents and date.`,
  kindLabel: 'Edition type',
  all: 'All',
  date: 'Date',
  filter: 'Filter',
  clear: 'Clear',
  rowTag: 'edition',
  archiveEmptyTitle: 'No editions found',
  archiveEmptyText: 'Change the date or edition type filter.',
  allEditions: 'All editions',
  speechLang: 'en-US',
}

const dictionaries: Record<Locale, DigestDictionary> = { uz, ru, en }
export const getDigestDictionary = (locale: Locale) => dictionaries[locale]
