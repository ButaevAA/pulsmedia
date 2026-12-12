import type { GlobalConfig } from 'payload'

import { isAdmin } from '../access'

/** Sayt darajasidagi SEO va identifikatsiya sozlamalari (PLAN.md 7.4, 7.8, 7.9). Maxfiy kalitlar bu yerda emas, .env da. */
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Sayt sozlamalari',
  admin: { group: 'Tizim' },
  access: { read: () => true, update: isAdmin },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Nashr',
          fields: [
            { name: 'siteName', type: 'text', defaultValue: 'puls.', required: true },
            { name: 'tagline', type: 'text', localized: true },
            { name: 'description', type: 'textarea', localized: true, label: 'Nashr tavsifi' },
            { name: 'primaryDomain', type: 'text', defaultValue: 'https://pulsnotes.uz', admin: { description: 'https, www’siz, oxirida slash siyosati: bor.' } },
            { name: 'telegramUrl', type: 'text', defaultValue: 'https://t.me/pulsnotes' },
            { name: 'organizationSameAs', type: 'array', label: 'Nashrning rasmiy profillari (sameAs)', fields: [{ name: 'url', type: 'text', required: true }] },
            { name: 'alternateNames', type: 'array', label: 'Haqiqiy muqobil nomlar (alternateName)', fields: [{ name: 'value', type: 'text', required: true }] },
            { name: 'founder', type: 'relationship', relationTo: 'authors', label: 'Asoschi' },
            { name: 'logo', type: 'upload', relationTo: 'media' },
            { name: 'defaultOgImage', type: 'upload', relationTo: 'media', label: 'Standart ulashish rasmi' },
          ],
        },
        {
          label: 'SEO shablonlari',
          fields: [
            { name: 'homeTitle', type: 'text', localized: true },
            { name: 'homeDescription', type: 'textarea', localized: true },
            { name: 'sectionTitleTemplate', type: 'text', localized: true, defaultValue: '{name} — puls.' },
            { name: 'topicTitleTemplate', type: 'text', localized: true, defaultValue: '{name} — puls.' },
            { name: 'organizationTitleTemplate', type: 'text', localized: true, defaultValue: '{name} yangiliklari — puls.' },
            { name: 'authorTitleTemplate', type: 'text', localized: true, defaultValue: '{name} — puls.' },
          ],
        },
        {
          label: 'Botlar va indekslar',
          fields: [
            {
              name: 'indexingEnabled',
              type: 'checkbox',
              defaultValue: false,
              label: 'Saytni qidiruv tizimlariga ochish (indekslash yoqilgan)',
              admin: {
                description:
                  'O‘chiq bo‘lsa robots.txt hamma botlarga “Disallow: /” beradi va IndexNow xabar yubormaydi (test/staging sayt tasodifan indekslanmasligi uchun). Faqat asosiy domendagi ishchi saytda yoqing.',
              },
            },
            {
              name: 'crawlers',
              type: 'group',
              label: 'robots.txt (standart: ruxsat)',
              fields: [
                { name: 'searchBots', type: 'checkbox', defaultValue: true, label: 'Qidiruv: OAI-SearchBot, Claude-SearchBot, PerplexityBot' },
                { name: 'userFetchers', type: 'checkbox', defaultValue: true, label: 'Foydalanuvchi so‘rovi: ChatGPT-User, Claude-User' },
                { name: 'trainingBots', type: 'checkbox', defaultValue: true, label: 'Model o‘qitish: GPTBot, ClaudeBot (qidiruvga ta’sir qilmaydi)' },
                { name: 'googleExtended', type: 'checkbox', defaultValue: true, label: 'Google-Extended (Gemini; Google Search’ga ta’sir qilmaydi)' },
                { name: 'yandex', type: 'checkbox', defaultValue: true, label: 'YandexBot va YandexAdditional' },
              ],
            },
            { name: 'googleVerification', type: 'text', label: 'Google Search Console tasdiqlash kodi' },
            { name: 'bingVerification', type: 'text', label: 'Bing Webmaster tasdiqlash kodi' },
            { name: 'yandexVerification', type: 'text', label: 'Yandex Webmaster tasdiqlash kodi' },
          ],
        },
      ],
    },
  ],
}
