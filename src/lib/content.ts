/** Kontent formatlari (asosiy prompt 6-bo‘lim). Bitta Article modeli + format maydoni. */
export const contentFormats = [
  { value: 'news', label: 'Yangilik', schemaType: 'NewsArticle' },
  { value: 'digest', label: 'Dayjest bandi', schemaType: 'NewsArticle' },
  { value: 'analysis', label: 'Tahlil', schemaType: 'Article' },
  { value: 'opinion', label: 'Mualliflik maqolasi', schemaType: 'Article' },
  { value: 'numbers', label: 'Raqam va grafik', schemaType: 'Article' },
  { value: 'explainer', label: 'Amaliy izoh', schemaType: 'Article' },
  { value: 'review', label: 'Mahsulot sharhi / taqqoslash', schemaType: 'Article' },
  { value: 'case', label: 'Startap / moliyaviy AI misoli', schemaType: 'Article' },
  { value: 'interview', label: 'Intervyu', schemaType: 'Article' },
  { value: 'update', label: 'Voqea natijasi / yangilanish', schemaType: 'NewsArticle' },
] as const

export type ContentFormat = (typeof contentFormats)[number]['value']
