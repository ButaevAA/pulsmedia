/** Public Data API ruxsat etilgan qiymatlari (sof modul: marshrutlar, OpenAPI va testlar uchun bitta manba). */
export { DOC_STATUSES, DOC_TYPES } from '../regulations'
export { SECTION_KEYS } from '../routes'

/** search.ts dagi RESULT_TYPES nusxasi (u server-only); mosligi data.ts da tip darajasida tekshiriladi. */
export const SEARCH_TYPES = ['article', 'topic', 'entity', 'product', 'dataset', 'document'] as const

/** Organizations.type tanlovlari (src/collections/Organizations.ts). */
export const ENTITY_TYPES = ['bank', 'payments', 'fintech', 'regulator', 'international', 'government', 'other'] as const

export const DATASET_FREQUENCIES = ['year', 'quarter', 'month'] as const
