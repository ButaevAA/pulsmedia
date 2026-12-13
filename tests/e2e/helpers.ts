import type { APIRequestContext } from '@playwright/test'

import { readState, type E2EState } from './setup/state'

export const BASE = (process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
export const LOCALES = ['uz', 'ru', 'en'] as const
export type L = (typeof LOCALES)[number]

/** Hub hosti: NEXT_PUBLIC_HUB_URL yoki agents.<asosiy host>. Node DNS `*.localhost` ni ochmaydi — API so‘rovlari Host sarlavhasi bilan. */
export const HUB = (process.env.NEXT_PUBLIC_HUB_URL ?? `http://agents.${new URL(BASE).host}`).replace(/\/$/, '')
export const HUB_HOST = new URL(HUB).host

export const state = (): E2EState => readState()

// ── Xom HTML’dan o‘qish (oddiy, bog‘liqliksiz) ──
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1]
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')

export function parsePage(html: string) {
  const htmlTag = html.match(/<html[^>]*>/i)?.[0] ?? ''
  const links = [...html.matchAll(/<link\s[^>]*>/gi)].map((m) => m[0])
  const canonical = links.map((l) => (attr(l, 'rel') === 'canonical' ? attr(l, 'href') : undefined)).find(Boolean)
  const alternates = links
    .filter((l) => attr(l, 'rel') === 'alternate' && attr(l, 'hrefLang'))
    .map((l) => ({ lang: attr(l, 'hrefLang')!, href: decode(attr(l, 'href')!) }))
  const ld = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]!)
  const anchors = (region: string) => [...region.matchAll(/<a\s[^>]*href="([^"]*)"/gi)].map((m) => decode(m[1]!))
  const between = (open: RegExp, close: string) => {
    const m = html.match(open)
    if (!m || m.index === undefined) return ''
    const end = html.indexOf(close, m.index)
    return html.slice(m.index, end < 0 ? undefined : end)
  }
  return {
    lang: attr(htmlTag, 'lang'),
    canonical: canonical ? decode(canonical) : undefined,
    alternates,
    ld,
    h1Count: (html.match(/<h1[\s>]/gi) ?? []).length,
    navLinks: anchors(between(/<nav class="v5-nav"[^>]*>/i, '</nav>')),
    footerLinks: anchors(between(/<footer[^>]*>/i, '</footer>')),
    switcher: [...between(/<details class="p26-lang"[^>]*>/i, '</details>').matchAll(/<a\s[^>]*>/gi)].map((m) => ({ lang: attr(m[0], 'hrefLang')!, href: decode(attr(m[0], 'href')!) })),
    hasShell: /class="v5-nav"/.test(html) && /<footer/.test(html),
  }
}

export const pathOf = (url: string) => (url.startsWith('http') ? new URL(url).pathname + new URL(url).search : url)

// ── Payload admin REST (CSRF: Origin sarlavhasi) ──
export const adminHeaders = (token?: string) => ({
  Origin: BASE,
  'Content-Type': 'application/json',
  ...(token ? { Authorization: `JWT ${token}` } : {}),
})

export async function login(request: APIRequestContext, email: string, password: string): Promise<string> {
  const res = await request.post(`${BASE}/api/users/login`, { headers: adminHeaders(), data: { email, password } })
  if (!res.ok()) throw new Error(`login ${email}: ${res.status()} ${await res.text()}`)
  return (await res.json()).token as string
}

// ── Gate’dan o‘tadigan material (scripts/smoke-publish-gate.ts dagi “yaxshi yangilik” bilan bir xil) ──
const CBU = 'https://cbu.uz/uz/press_center/releases/e2e-stavka/'
const t = (text: string) => ({ type: 'text', version: 1, text, format: 0, detail: 0, mode: 'normal', style: '' })
const para = (children: unknown[]) => ({ type: 'paragraph', version: 1, direction: 'ltr', format: '', indent: 0, textFormat: 0, children })
const a = (text: string, url: string) => ({ type: 'link', version: 3, direction: 'ltr', format: '', indent: 0, fields: { linkType: 'custom', url, newTab: true }, children: [t(text)] })

export function goodArticle(s: E2EState, title: string) {
  return {
    section: s.sectionId,
    format: 'news',
    authors: [s.authorId],
    topics: [s.topicId],
    organizations: [s.orgId],
    sources: [{ name: 'Markaziy bank', url: CBU, kind: 'primary', publishedAt: '2026-12-01' }],
    facts: [{ claim: 'Asosiy stavka yillik 14%', claimType: 'fact', value: 14, unit: '%', period: '2026-12', sourceUrl: CBU, checkedAt: '2026-12-01', verified: true }],
    title,
    lead: 'Markaziy bank asosiy stavkani yillik 14% darajasida qoldirdi: kredit va depozit foizlari yaqin oylarda sezilarli o‘zgarmasligi kutilmoqda.',
    keyPoints: [{ text: 'Asosiy stavka — yillik 14%.' }, { text: 'Kredit va depozit foizlari keskin o‘zgarmaydi.' }, { text: 'Keyingi yig‘ilish yanvarda.' }],
    body: {
      root: {
        type: 'root', version: 1, direction: 'ltr', format: '', indent: 0,
        children: [
          para([a('Markaziy bank', CBU), t(' boshqaruvi 1-dekabr kuni asosiy stavkani yillik 14% darajasida o‘zgarishsiz qoldirdi. Regulyator inflyatsiya kutilmalari hali yuqoriligini va pul-kredit sharoitlari qat’iy saqlanishini ta’kidladi.')]),
          para([t('Bu qaror bank kreditlari va depozitlari bo‘yicha foizlarga yaqin oylarda sezilarli o‘zgarish bo‘lmasligini anglatadi. Keyingi yig‘ilish yanvar oyida bo‘lib o‘tadi; unda yangi makroiqtisodiy prognoz ham e’lon qilinadi.')]),
          para([t('Tahlilchilar stavka pasayishi uchun inflyatsiyaning barqaror sekinlashuvi kerakligini aytmoqda. Qarzdorlar uchun bu oylik to‘lovlar hozircha avvalgidek qolishini bildiradi.')]),
        ],
      },
    },
    intent: 'Markaziy bank stavkani o‘zgartirdimi?',
    seoDescription: `Markaziy bank asosiy stavkani 14% da saqladi: bu kredit va depozit foizlari uchun nimani anglatadi va keyingi qaror qachon (${title.slice(-20)}).`,
    translationStatus: 'ready',
  }
}

/** Bir necha marta urinish (ISR qayta tekshiruvi fon rejimida tugashi uchun). */
export async function eventually<T>(fn: () => Promise<T>, ok: (v: T) => boolean, tries = 10, delayMs = 500): Promise<T> {
  let last: T = await fn()
  for (let i = 1; i < tries && !ok(last); i++) {
    await new Promise((r) => setTimeout(r, delayMs))
    last = await fn()
  }
  return last
}
