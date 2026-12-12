import { postgresAdapter } from '@payloadcms/db-postgres'
import { s3Storage } from '@payloadcms/storage-s3'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { en } from '@payloadcms/translations/languages/en'
import { ru } from '@payloadcms/translations/languages/ru'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { Articles } from './collections/Articles'
import { Authors } from './collections/Authors'
import { Datasets } from './collections/Datasets'
import { Digests } from './collections/Digests'
import { Media } from './collections/Media'
import { Organizations } from './collections/Organizations'
import { Redirects } from './collections/Redirects'
import { Sections } from './collections/Sections'
import { Topics } from './collections/Topics'
import { Users } from './collections/Users'
import { AboutPage } from './globals/AboutPage'
import { Homepage } from './globals/Homepage'
import { PremiumPage } from './globals/PremiumPage'
import { SiteSettings } from './globals/SiteSettings'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  serverURL: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  admin: {
    user: Users.slug,
    // Gravatar o‘rniga standart avatar (tashqi so‘rovsiz).
    avatar: 'default',
    meta: { titleSuffix: ' — puls. CMS' },
    components: {
      graphics: { Logo: '/components/admin/Brand#Logo', Icon: '/components/admin/Brand#Icon' },
    },
    importMap: { baseDir: path.resolve(dirname) },
    dateFormat: 'dd.MM.yyyy HH:mm',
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
  collections: [Articles, Digests, Authors, Topics, Organizations, Datasets, Sections, Media, Redirects, Users],
  globals: [Homepage, SiteSettings, AboutPage, PremiumPage],
  jobs: {
    // Rejalashtirilgan nashr (Asia/Samarkand). Server ishga tushganda har daqiqa tekshiriladi.
    autoRun: [{ cron: '* * * * *', queue: 'default' }],
    shouldAutoRun: () => process.env.PAYLOAD_DISABLE_JOBS !== '1',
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
  plugins: [
    // Ixtiyoriy S3-mos media saqlash (R2, MinIO, mahalliy S3). S3_BUCKET berilmasa — mahalliy disk (media/).
    // Fayl URL’lari o‘zgarmaydi: /api/media/file/... Payload orqali beriladi (access control saqlanadi).
    s3Storage({
      enabled: Boolean(process.env.S3_BUCKET),
      collections: { media: true },
      bucket: process.env.S3_BUCKET || '',
      config: {
        endpoint: process.env.S3_ENDPOINT || undefined,
        region: process.env.S3_REGION || 'auto',
        forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
        },
      },
    }),
  ],
})
