/** “Statistika” ko‘rinishi manzili (payload.config.ts → admin.components.views.statistika). Maqola sahifasi: `${STATS_VIEW_URL}/:id`. */
export const STATS_VIEW_PATH = '/statistika'
export const STATS_VIEW_URL = `/admin${STATS_VIEW_PATH}`
export const STATS_TITLE = 'Statistika'
export const statsArticleUrl = (id: number | string) => `${STATS_VIEW_URL}/${id}`
/** CSV eksport endpoint’i (AnalyticsDaily endpoints). */
export const STATS_CSV_URL = '/api/analytics-daily/article-stats/'
