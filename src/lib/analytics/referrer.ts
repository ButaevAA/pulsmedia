import type { LandingChannel, LandingSource } from './metrics'

/**
 * Referrer HOST (faqat xost, yo‘l/so‘rov emas) → kanal va manba. Sof funksiya (klient va server).
 * Referrer’siz kelgan AI trafigi aniqlanmaydi: u `direct` bo‘lib qoladi (addendum 8).
 */

export type ReferrerClass = { channel: LandingChannel | 'internal'; source: LandingSource | 'internal' }

type Rule = { test: (h: string) => boolean; channel: LandingChannel; source: LandingSource }

const eq = (...hosts: string[]) => (h: string) => hosts.some((x) => h === x || h.endsWith('.' + x))

// Tartib muhim: aniqroq qoidalar (gemini.google.com) umumiylaridan (google.*) oldin.
const RULES: Rule[] = [
  { test: eq('chatgpt.com', 'chat.openai.com'), channel: 'ai', source: 'chatgpt' },
  { test: eq('perplexity.ai', 'perplexity.com'), channel: 'ai', source: 'perplexity' },
  { test: eq('gemini.google.com', 'bard.google.com'), channel: 'ai', source: 'gemini' },
  { test: eq('copilot.microsoft.com'), channel: 'ai', source: 'copilot' },
  { test: eq('claude.ai'), channel: 'ai', source: 'claude' },
  { test: eq('chat.deepseek.com'), channel: 'ai', source: 'deepseek' },
  { test: eq('grok.com'), channel: 'ai', source: 'grok' },
  { test: eq('chat.mistral.ai'), channel: 'ai', source: 'mistral' },
  { test: eq('you.com'), channel: 'ai', source: 'you' },
  { test: (h) => /(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(h), channel: 'search', source: 'google' },
  { test: eq('bing.com'), channel: 'search', source: 'bing' },
  { test: (h) => /(^|\.)yandex\.[a-z]{2,3}(\.[a-z]{2})?$/.test(h) || eq('ya.ru')(h), channel: 'search', source: 'yandex' },
  { test: eq('duckduckgo.com'), channel: 'search', source: 'duckduckgo' },
  { test: eq('search.yahoo.com'), channel: 'search', source: 'yahoo' },
  { test: eq('ecosia.org'), channel: 'search', source: 'ecosia' },
  { test: eq('baidu.com'), channel: 'search', source: 'baidu' },
  { test: eq('go.mail.ru'), channel: 'search', source: 'mail_ru' },
  { test: eq('t.me', 'telegram.org', 'telegram.me'), channel: 'social', source: 'telegram' },
  { test: eq('facebook.com', 'fb.com'), channel: 'social', source: 'facebook' },
  { test: eq('instagram.com'), channel: 'social', source: 'instagram' },
  { test: eq('x.com', 'twitter.com', 't.co'), channel: 'social', source: 'x' },
  { test: eq('linkedin.com', 'lnkd.in'), channel: 'social', source: 'linkedin' },
  { test: eq('vk.com', 'vk.ru'), channel: 'social', source: 'vk' },
  { test: eq('ok.ru'), channel: 'social', source: 'ok' },
  { test: eq('youtube.com', 'youtu.be'), channel: 'social', source: 'youtube' },
  { test: eq('reddit.com'), channel: 'social', source: 'reddit' },
  { test: eq('whatsapp.com', 'wa.me'), channel: 'social', source: 'whatsapp' },
  { test: eq('threads.net', 'threads.com'), channel: 'social', source: 'threads' },
]

/** Xostni normallashtiradi: kichik harf, port va oxirgi nuqtasiz, "www." siz. Yaroqsiz bo‘lsa ''. */
export function normalizeHost(host: string | null | undefined): string {
  if (!host) return ''
  const h = host.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '').replace(/^www\./, '')
  return /^[a-z0-9.-]{1,253}$/.test(h) && h.includes('.') ? h : h === 'localhost' ? h : ''
}

function ruleFor(host: string): Rule | undefined {
  return RULES.find((r) => r.test(host))
}

/**
 * utm_source qiymati (masalan OpenAI qo‘shadigan `utm_source=chatgpt.com`) ma’lum manbami?
 * Ma’lum bo‘lsa manba nomini qaytaradi; klient faqat shunday qiymatni yuboradi.
 */
const UTM_NAMES: Record<string, LandingSource> = {
  chatgpt: 'chatgpt',
  openai: 'chatgpt',
  perplexity: 'perplexity',
  gemini: 'gemini',
  copilot: 'copilot',
  claude: 'claude',
  deepseek: 'deepseek',
  telegram: 'telegram',
}
export function knownUtmSource(utm: string | null | undefined): string | null {
  const v = (utm ?? '').trim().toLowerCase()
  if (!v || v.length > 64) return null
  if (UTM_NAMES[v]) return v
  const h = normalizeHost(v)
  return h && h !== 'localhost' && ruleFor(h) ? h : null
}

function utmClass(utm: string): ReferrerClass | null {
  const v = knownUtmSource(utm)
  if (!v) return null
  const named = UTM_NAMES[v]
  if (named) {
    const r = RULES.find((x) => x.source === named)!
    return { channel: r.channel, source: r.source }
  }
  const r = ruleFor(v)
  return r ? { channel: r.channel, source: r.source } : null
}

/**
 * refHost — referrer xosti (bo‘sh = referrer yo‘q), siteHost — saytning o‘z xost(lar)i.
 * O‘z saytidan kelgan (self-referral) → 'internal' (landing sifatida sanalmaydi).
 */
export function classifyReferrer(refHost: string | null | undefined, siteHost: string | string[], utmSource?: string | null): ReferrerClass {
  const own = (Array.isArray(siteHost) ? siteHost : [siteHost]).map(normalizeHost).filter(Boolean)
  const h = normalizeHost(refHost)
  if (h && own.includes(h)) return { channel: 'internal', source: 'internal' }
  const fromUtm = utmSource ? utmClass(utmSource) : null
  if (fromUtm) return fromUtm
  if (!h) return { channel: 'direct', source: 'direct' }
  const r = ruleFor(h)
  return r ? { channel: r.channel, source: r.source } : { channel: 'other', source: 'unknown' }
}
