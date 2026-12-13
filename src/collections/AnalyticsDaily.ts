import type { CollectionConfig } from 'payload'

import { isEditorOrAdmin } from '../access'
import { crawlImportHandler } from '../lib/analytics/crawl-import'
import { analyticsExportHandler } from '../lib/geo/endpoints'
import { METRIC_LABELS, METRICS } from '../lib/analytics/metrics'
import { articleStatsCsvHandler } from '../lib/stats/endpoint'

/**
 * GEO tahlil: kunlik agregat hisoblagichlar (PLAN.md 12.3 PR 12, GEO-05).
 * Faqat server yozadi (src/lib/analytics/record.ts — SQL upsert; crawl log importi). IP, User-Agent,
 * cookie/qurilma ID va to‘liq referrer URL saqlanmaydi.
 * dim1/dim2/dim3 ma’nosi metrikaga bog‘liq — src/lib/analytics/metrics.ts dagi izohga qarang:
 *   pageview: locale / sahifa turi / maqola ID; landing: kanal / manba / locale;
 *   cta_view, cta_click: joylashuv / locale; rec_click: maqola ID / locale;
 *   markdown_fetch: 200|304|404 / locale / maqola ID; api_request: endpoint / 2xx|4xx|429|5xx;
 *   crawl: bot / verified|unverified / pathGroup:statusClass.
 */
export const AnalyticsDaily: CollectionConfig = {
  slug: 'analytics-daily',
  labels: { singular: 'Kunlik hisoblagich', plural: 'Kunlik hisoblagichlar' },
  admin: {
    group: 'Tahlil',
    useAsTitle: 'day',
    defaultColumns: ['day', 'metric', 'dim1', 'dim2', 'dim3', 'count'],
    description:
      'Birinchi tomon agregat sonlari (kun bo‘yicha). Shaxsiy ma’lumot saqlanmaydi. Referrer’siz kelgan AI trafigi “direct” bo‘lib qolishi mumkin; faqat User-Agent bo‘yicha aniqlangan bot “verified” hisoblanmaydi.',
  },
  access: {
    read: isEditorOrAdmin,
    // Yozuv faqat server yordamchisi orqali (SQL upsert); REST/GraphQL/admin orqali yopiq.
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  defaultSort: '-day',
  // Crawl log importi (admin/muharrir): POST /api/analytics-daily/import-crawl/ (multipart `file`).
  // CSV eksport (admin/muharrir): GET /api/analytics-daily/export/?from=YYYY-MM-DD&to=YYYY-MM-DD&metric=…
  // Maqolalar statistikasi CSV (admin/muharrir): GET /api/analytics-daily/article-stats/?from&to&locale&section&author
  endpoints: [
    { path: '/import-crawl', method: 'post', handler: crawlImportHandler },
    { path: '/export', method: 'get', handler: analyticsExportHandler },
    { path: '/article-stats', method: 'get', handler: articleStatsCsvHandler },
  ],
  indexes: [{ fields: ['day', 'metric', 'dim1', 'dim2', 'dim3'], unique: true }],
  fields: [
    { name: 'day', type: 'text', required: true, index: true, label: 'Kun (YYYY-MM-DD, Toshkent)', admin: { readOnly: true } },
    { name: 'metric', type: 'select', required: true, label: 'Metrika', options: METRICS.map((m) => ({ label: METRIC_LABELS[m], value: m })), admin: { readOnly: true } },
    { name: 'dim1', type: 'text', required: true, defaultValue: '', label: 'O‘lcham 1', admin: { readOnly: true } },
    { name: 'dim2', type: 'text', required: true, defaultValue: '', label: 'O‘lcham 2', admin: { readOnly: true } },
    { name: 'dim3', type: 'text', required: true, defaultValue: '', label: 'O‘lcham 3', admin: { readOnly: true } },
    { name: 'count', type: 'number', required: true, defaultValue: 0, label: 'Soni', admin: { readOnly: true } },
  ],
}
