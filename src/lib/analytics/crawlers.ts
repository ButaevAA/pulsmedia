import { BlockList, isIP } from 'node:net'

import { crawlStatusClass, rowKey, tashkentDay, type CountRow, type CrawlBot } from './metrics'
import { pathGroupOf } from './page-type'

/**
 * Crawler log importi (Caddy JSON access log). Xom IP va User-Agent faqat xotirada ishlatiladi:
 * natijadagi qatorlar faqat kun / bot / verified|unverified / pathGroup:status / son.
 *
 * Tekshiruv (verification) — User-Agent hech qachon o‘zi yetarli emas:
 * - Google, Bing, Yandex, Apple: forward-confirmed reverse DNS (PTR → rasmiy domen → A/AAAA shu IP).
 * - OpenAI (GPTBot, OAI-SearchBot, ChatGPT-User), Perplexity (PerplexityBot), Anthropic (ClaudeBot):
 *   rasmiy IP ro‘yxatlari (JSON). Ro‘yxat olinmasa — `unverified`.
 * - other-bot — har doim `unverified`.
 */

export type CaddyHit = { ts: Date; ip: string; ua: string; path: string; status: number; host: string; accept: string }

const header = (h: unknown, name: string): string => {
  if (!h || typeof h !== 'object') return ''
  for (const [k, v] of Object.entries(h as Record<string, unknown>)) {
    if (k.toLowerCase() !== name) continue
    return Array.isArray(v) ? String(v[0] ?? '') : typeof v === 'string' ? v : ''
  }
  return ''
}

/** Bitta Caddy JSON log qatori → so‘rov ma’lumoti. Access log bo‘lmasa yoki buzuq bo‘lsa — null. */
export function parseCaddyJsonLine(line: string): CaddyHit | null {
  const i = line.indexOf('{')
  if (i < 0) return null
  let o: Record<string, unknown>
  try {
    o = JSON.parse(line.slice(i)) as Record<string, unknown>
  } catch {
    return null
  }
  const req = o.request as Record<string, unknown> | undefined
  if (!req || typeof req !== 'object') return null
  const status = Number(o.status)
  const tsRaw = o.ts
  const ts = typeof tsRaw === 'number' ? new Date(tsRaw * 1000) : typeof tsRaw === 'string' ? new Date(tsRaw) : null
  if (!ts || Number.isNaN(ts.getTime()) || !Number.isInteger(status)) return null
  const ip = String(req.client_ip || req.remote_ip || '').trim()
  const uri = String(req.uri ?? '')
  const path = uri.split('?')[0] || '/'
  return { ts, ip, ua: header(req.headers, 'user-agent'), path, status, host: String(req.host ?? ''), accept: header(req.headers, 'accept') }
}

const BOT_RULES: [RegExp, CrawlBot][] = [
  [/oai-searchbot/i, 'oai-searchbot'],
  [/chatgpt-user/i, 'chatgpt-user'],
  [/gptbot/i, 'gptbot'],
  [/claudebot|claude-searchbot|claude-user/i, 'claudebot'],
  [/perplexitybot/i, 'perplexitybot'],
  [/googlebot|google-inspectiontool|googleother|storebot-google|adsbot-google|mediapartners-google/i, 'googlebot'],
  [/bingbot|bingpreview|adidxbot/i, 'bingbot'],
  [/yandex(bot|images|mobilebot|accessibilitybot|metrika|news|blogs|renderresourcesbot)|yandex\.com\/bots/i, 'yandexbot'],
  [/applebot/i, 'applebot'],
]

/** Umumiy bot/skript belgilari (collect endpoint ham shuni ishlatadi). */
export const GENERIC_BOT_RE = /bot\b|bot\/|crawl|spider|slurp|scrap|fetch|preview|headless|phantom|python-|python\/|curl\/|wget|httpclient|okhttp|go-http|java\/|axios|node-fetch|libwww|monitor|lighthouse|pingdom|uptime|facebookexternalhit|embedly|whatsapp|telegrambot/i

/** User-Agent → bot nomi; oddiy brauzer bo‘lsa null. */
export function botOf(ua: string | null | undefined): CrawlBot | null {
  const s = ua ?? ''
  if (!s.trim()) return 'other-bot'
  for (const [re, bot] of BOT_RULES) if (re.test(s)) return bot
  return GENERIC_BOT_RE.test(s) ? 'other-bot' : null
}

/** Forward-confirmed reverse DNS uchun rasmiy domenlar. */
export const RDNS_SUFFIXES: Partial<Record<CrawlBot, string[]>> = {
  googlebot: ['.googlebot.com', '.google.com', '.googleusercontent.com'],
  bingbot: ['.search.msn.com'],
  yandexbot: ['.yandex.ru', '.yandex.net', '.yandex.com'],
  applebot: ['.applebot.apple.com'],
}

/** Rasmiy IP ro‘yxatlari (2026-12 holatiga: developers.openai.com/api/docs/bots, docs.perplexity.ai, support.claude.com). */
export const IP_RANGE_URLS: Partial<Record<CrawlBot, string>> = {
  gptbot: 'https://openai.com/gptbot.json',
  'oai-searchbot': 'https://openai.com/searchbot.json',
  'chatgpt-user': 'https://openai.com/chatgpt-user.json',
  perplexitybot: 'https://www.perplexity.ai/perplexitybot.json',
  claudebot: 'https://claude.com/crawling/bots.json',
}

const CIDR_RE = /^[0-9a-f:.]+(\/\d{1,3})?$/i

/** Har qanday JSON tuzilmadan CIDR/IP qatorlarini yig‘adi ({prefixes:[{ipv4Prefix}]}, oddiy massiv va h.k.). */
export function extractPrefixes(json: unknown, out: string[] = []): string[] {
  if (typeof json === 'string') {
    const s = json.trim()
    if (CIDR_RE.test(s) && isIP(s.split('/')[0]!)) out.push(s)
  } else if (Array.isArray(json)) for (const v of json) extractPrefixes(v, out)
  else if (json && typeof json === 'object') for (const v of Object.values(json)) extractPrefixes(v, out)
  return out
}

export function buildBlockList(prefixes: string[]): BlockList {
  const bl = new BlockList()
  for (const p of prefixes) {
    const [addr, bits] = p.split('/')
    const fam = isIP(addr!)
    if (!fam) continue
    const type = fam === 6 ? 'ipv6' : 'ipv4'
    try {
      if (bits === undefined) bl.addAddress(addr!, type)
      else bl.addSubnet(addr!, Number(bits), type)
    } catch {
      // yaroqsiz prefiks — o‘tkazib yuboriladi
    }
  }
  return bl
}

export type VerifyDeps = {
  reverse: (ip: string) => Promise<string[]>
  resolve: (host: string) => Promise<string[]>
  /** Bot uchun rasmiy prefikslar; olinmasa null. */
  ipRanges: (bot: CrawlBot) => Promise<string[] | null>
  timeoutMs?: number
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    t.unref?.()
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    )
  })
}

const sameIp = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/**
 * Import davomida keshlanadigan tekshiruvchi. Faqat to‘liq mos kelganda true; har qanday xato,
 * timeout yoki ro‘yxat yo‘qligi → false (unverified).
 */
export function createVerifier(deps: VerifyDeps) {
  const ms = deps.timeoutMs ?? 3000
  const cache = new Map<string, Promise<boolean>>()
  const lists = new Map<CrawlBot, Promise<BlockList | null>>()
  const listStatus: Partial<Record<CrawlBot, 'ok' | 'unavailable'>> = {}

  function listFor(bot: CrawlBot) {
    let p = lists.get(bot)
    if (!p) {
      p = withTimeout(deps.ipRanges(bot), ms * 3)
        .then((prefixes) => {
          const ok = !!prefixes && prefixes.length > 0
          listStatus[bot] = ok ? 'ok' : 'unavailable'
          return ok ? buildBlockList(prefixes!) : null
        })
        .catch(() => ((listStatus[bot] = 'unavailable'), null))
      lists.set(bot, p)
    }
    return p
  }

  async function fcrdns(ip: string, suffixes: string[]): Promise<boolean> {
    const names = await withTimeout(deps.reverse(ip), ms)
    for (const raw of names) {
      const name = raw.toLowerCase().replace(/\.$/, '')
      if (!suffixes.some((s) => name.endsWith(s))) continue
      const addrs = await withTimeout(deps.resolve(name), ms).catch(() => [] as string[])
      if (addrs.some((a) => sameIp(a, ip))) return true
    }
    return false
  }

  async function run(bot: CrawlBot, ip: string): Promise<boolean> {
    const fam = isIP(ip)
    if (!fam) return false
    const suffixes = RDNS_SUFFIXES[bot]
    if (suffixes) return fcrdns(ip, suffixes).catch(() => false)
    if (IP_RANGE_URLS[bot]) {
      const bl = await listFor(bot)
      return !!bl && bl.check(ip, fam === 6 ? 'ipv6' : 'ipv4')
    }
    return false
  }

  return {
    verify(bot: CrawlBot, ip: string): Promise<boolean> {
      const k = `${bot} ${ip}`
      let p = cache.get(k)
      if (!p) {
        p = run(bot, ip).catch(() => false)
        cache.set(k, p)
      }
      return p
    },
    listStatus: () => ({ ...listStatus }),
  }
}

/** Haqiqiy DNS / HTTP bilan bog‘liqliklar (import endpoint). */
export async function defaultVerifyDeps(): Promise<VerifyDeps> {
  const dns = await import('node:dns')
  const r = new dns.promises.Resolver({ timeout: 2500, tries: 1 })
  return {
    reverse: (ip) => r.reverse(ip),
    resolve: async (host) => {
      const [a, b] = await Promise.allSettled([r.resolve4(host), r.resolve6(host)])
      return [...(a.status === 'fulfilled' ? a.value : []), ...(b.status === 'fulfilled' ? b.value : [])]
    },
    ipRanges: async (bot) => {
      const url = IP_RANGE_URLS[bot]
      if (!url) return null
      const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } })
      if (!res.ok) return null
      const text = await res.text()
      if (text.length > 2_000_000) return null
      return extractPrefixes(JSON.parse(text))
    },
  }
}

/** Xotiradagi yig‘ma: kalit = kun | bot | ip | pathGroup:status (IP faqat tekshiruv uchun). */
export type CrawlTally = Map<string, { day: string; bot: CrawlBot; ip: string; group: string; n: number }>

/** Bitta qatorni yig‘maga qo‘shadi. Bot bo‘lmasa (oddiy brauzer) — false. */
export function tallyHit(tally: CrawlTally, hit: CaddyHit): boolean {
  const bot = botOf(hit.ua)
  if (!bot) return false
  const day = tashkentDay(hit.ts)
  const group = `${pathGroupOf(hit.path, { accept: hit.accept })}:${crawlStatusClass(hit.status)}`
  const k = `${day}|${bot}|${hit.ip}|${group}`
  const cur = tally.get(k)
  if (cur) cur.n += 1
  else tally.set(k, { day, bot, ip: hit.ip, group, n: 1 })
  return true
}

/** Yig‘ma + tekshiruv natijasi → analytics_daily qatorlari (IP va UA tushib qoladi). */
export async function foldCrawl(tally: CrawlTally, verify: (bot: CrawlBot, ip: string) => Promise<boolean>): Promise<CountRow[]> {
  const rows = new Map<string, CountRow>()
  for (const t of tally.values()) {
    const v = (await verify(t.bot, t.ip)) ? 'verified' : 'unverified'
    const row: CountRow = { day: t.day, metric: 'crawl', dim1: t.bot, dim2: v, dim3: t.group, count: 0 }
    const k = rowKey(row)
    const cur = rows.get(k) ?? row
    cur.count += t.n
    rows.set(k, cur)
  }
  return [...rows.values()]
}
