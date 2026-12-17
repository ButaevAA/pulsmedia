import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { en } from '@payloadcms/translations/languages/en'
import { ru } from '@payloadcms/translations/languages/ru'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { AnalyticsDaily } from './collections/AnalyticsDaily'
import { Articles } from './collections/Articles'
import { AuditLog } from './collections/AuditLog'
import { CrawlImports } from './collections/CrawlImports'
import { EditorialApiIdempotency, EditorialApiKeys, EditorialApiLog } from './collections/EditorialApi'
import { SeoGeoAudits } from './collections/SeoGeoAudits'
import { Authors } from './collections/Authors'
import { BenchmarkPrompts } from './collections/BenchmarkPrompts'
import { BenchmarkResponses } from './collections/BenchmarkResponses'
import { BenchmarkRuns } from './collections/BenchmarkRuns'
import { Datasets } from './collections/Datasets'
import { DatasetVersions } from './collections/DatasetVersions'
import { Observations } from './collections/Observations'
import { Digests } from './collections/Digests'
import { GlossaryTerms } from './collections/GlossaryTerms'
import { Media } from './collections/Media'
import { Organizations } from './collections/Organizations'
import { Redirects } from './collections/Redirects'
import { Regulations } from './collections/Regulations'
import { Sections } from './collections/Sections'
import { Sources } from './collections/Sources'
import { FinancialProducts } from './collections/FinancialProducts'
import { Topics } from './collections/Topics'
import { Users } from './collections/Users'
import { AboutPage } from './globals/AboutPage'
import { Homepage } from './globals/Homepage'
import { InfoPages } from './globals/InfoPages'
import { PremiumPage } from './globals/PremiumPage'
import { SiteSettings } from './globals/SiteSettings'
import { patchSchedulePublish } from './lib/schedule-publish'

const jobsEditorOnly = ({ req }: { req: { user?: unknown } }) => ['admin', 'editor'].includes((req.user as { role?: string } | null)?.role ?? '')

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// patchSchedulePublish: rejalashtirilgan nashr ham rol/tasdiq/tayyorlik hook’laridan o‘tadi, rad etilsa audit’ga yoziladi.
export default buildConfig({
  serverURL: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  admin: {
    user: Users.slug,
    // Gravatar o‘rniga standart avatar (tashqi so‘rovsiz).
    avatar: 'default',
    meta: { titleSuffix: ' — puls. CMS' },
    components: {
      graphics: { Logo: '/components/admin/Brand#Logo', Icon: '/components/admin/Brand#Icon' },
      // SEO/GEO QA ish ro‘yxati (PLAN.md 7.6, 12): faqat muharrir/admin, rol serverda tekshiriladi.
      // GEO Analytics (PLAN.md 12.3 PR 12, GEO-05; addendum 8): KPI, benchmark registri, manbalar holati — faqat muharrir/admin.
      views: {
        seoGeoQa: { Component: '/components/admin/qa/QaView#QaView', path: '/seo-geo-qa', meta: { title: 'SEO/GEO QA' } },
        geoAnalytics: { Component: '/components/admin/geo/GeoView#GeoView', path: '/geo-analytics', meta: { title: 'GEO Analytics' } },
        // Maqolalar statistikasi: /admin/statistika (ro‘yxat) va /admin/statistika/:id (maqola) — bitta ko‘rinish, segmentlar bo‘yicha.
        statistika: { Component: '/components/admin/stats/StatsView#StatsView', path: '/statistika', meta: { title: 'Statistika' } },
      },
      afterNavLinks: ['/components/admin/qa/QaNavLink#QaNavLink', '/components/admin/geo/GeoNavLink#GeoNavLink', '/components/admin/stats/StatsNavLink#StatsNavLink'],
      beforeDashboard: ['/components/admin/qa/QaDashboardCard#QaDashboardCard', '/components/admin/geo/GeoDashboardCard#GeoDashboardCard', '/components/admin/stats/StatsDashboardCard#StatsDashboardCard'],
    },
    importMap: { baseDir: path.resolve(dirname) },
    dateFormat: 'dd.MM.yyyy HH:mm',
    // Sana tanlagichlari va “Nashrni rejalashtirish” oynasi tahririyat vaqtida (UTC+5).
    timezones: {
      supportedTimezones: [{ label: 'Samarqand / Toshkent (UTC+5)', value: 'Asia/Samarkand' }],
      defaultTimezone: 'Asia/Samarkand',
    },
    livePreview: {
      breakpoints: [
        { name: 'mobile', label: 'Mobil', width: 390, height: 844 },
        { name: 'tablet', label: 'Planshet', width: 768, height: 1024 },
        { name: 'desktop', label: 'Desktop', width: 1440, height: 900 },
      ],
    },
  },
  // Admin interfeysi: Payload’da o‘zbekcha tarjima yo‘q; maydon nomlari o‘zbekcha yozilgan.
  i18n: { supportedLanguages: { en, ru }, fallbackLanguage: 'en' },
  collections: [Articles, Digests, Sources, Authors, Topics, Organizations, Regulations, Datasets, DatasetVersions, Observations, Sections, Media, Redirects, Users, AuditLog, SeoGeoAudits, FinancialProducts, GlossaryTerms, AnalyticsDaily, CrawlImports, BenchmarkPrompts, BenchmarkRuns, BenchmarkResponses, EditorialApiKeys, EditorialApiLog, EditorialApiIdempotency],
  globals: [Homepage, SiteSettings, AboutPage, PremiumPage, InfoPages],
  jobs: {
    // Rejalashtirilgan nashr (Asia/Samarkand). Server ishga tushganda har daqiqa tekshiriladi.
    autoRun: [{ cron: '* * * * *', queue: 'default' }],
    shouldAutoRun: () => process.env.PAYLOAD_DISABLE_JOBS !== '1',
    // Vazifalarni qo‘lda ishga tushirish / navbatga qo‘yish / bekor qilish (REST) — faqat muharrir va admin.
    access: { run: jobsEditorOnly, queue: jobsEditorOnly, cancel: jobsEditorOnly },
  },
  editor: lexicalEditor(),
  localization: {
    locales: [
      { code: 'uz', label: 'O‘zbekcha' },
      { code: 'ru', label: 'Русский' },
      { code: 'en', label: 'English' },
    ],
    defaultLocale: 'uz',
    // Tayyor bo‘lmagan tarjima boshqa tilning matni bilan to‘ldirilmaydi (PLAN.md 7.1, 9-band).
    fallback: false,
  },
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL || '' },
    migrationDir: path.resolve(dirname, 'migrations'),
    // Sxema faqat migratsiyalar orqali o‘zgaradi (dev push o‘chirilgan).
    push: false,
  }),
  sharp,
}).then(patchSchedulePublish)
