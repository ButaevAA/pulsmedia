/**
 * IndexNow (PLAN.md 7.8, T2): nashr, mazmunli yangilanish, slug o‘zgarishi va olib tashlashda Bing/Yandex’ga xabar.
 * Saqlashni hech qachon to‘xtatmaydi: fon so‘rovi, vaqt chegarasi bilan, xatolar faqat logga yoziladi.
 * O‘chiq: INDEXNOW_KEY yo‘q, NODE_ENV !== 'production' yoki Sayt sozlamalarida indekslash o‘chirgichi o‘chiq.
 * Bu modul Payload’ni import qilmaydi (proxy.ts va testlar ham ishlatadi).
 */

export const INDEXNOW_ENDPOINTS = ['https://api.indexnow.org/indexnow', 'https://yandex.com/indexnow']
export const INDEXNOW_TIMEOUT_MS = 5000
/** Protokol cheklovi: bitta so‘rovda ko‘pi bilan 10 000 URL. */
export const INDEXNOW_MAX_URLS = 10000

type Env = Record<string, string | undefined>

/** Kalit: 8–128 belgi, a-z A-Z 0-9 va “-” (IndexNow talabi). Noto‘g‘ri yoki bo‘sh bo‘lsa null. */
export function indexNowKey(env: Env = process.env): string | null {
  const key = env.INDEXNOW_KEY?.trim()
  return key && /^[A-Za-z0-9-]{8,128}$/.test(key) ? key : null
}

/** Ping yuborish mumkinmi (sozlamalardagi o‘chirgichdan tashqari). */
export function indexNowActive(env: Env = process.env): boolean {
  return !!indexNowKey(env) && env.NODE_ENV === 'production'
}

/** Kalit fayli /{kalit}.txt (proxy.ts dan). Kalit yo‘q yoki boshqa yo‘l — null (oddiy 404). */
export function indexNowKeyFile(pathname: string, env: Env = process.env): Response | null {
  const key = indexNowKey(env)
  if (!key || pathname !== `/${key}.txt`) return null
  return new Response(key, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}

export type LiveState = { urls: string[]; contentUpdatedAt?: string | null }

/**
 * Qaysi URL’lar haqida xabar berish kerak:
 * - URL to‘plami o‘zgarsa (nashr, olib tashlash, slug/bo‘lim o‘zgarishi, til qo‘shilishi/olinishi) — eski va yangi farqi;
 * - to‘plam o‘sha, lekin mazmunli yangilanish sanasi o‘zgarsa — barcha jonli URL’lar;
 * - aks holda (banner, bosishlar, ichki maydonlar) — hech narsa.
 */
export function indexNowUrls(before: LiveState | null | undefined, after: LiveState | null | undefined): string[] {
  const b = new Set(before?.urls ?? [])
  const a = new Set(after?.urls ?? [])
  const removed = [...b].filter((u) => !a.has(u))
  const added = [...a].filter((u) => !b.has(u))
  if (removed.length || added.length) return [...removed, ...added]
  if (a.size && (before?.contentUpdatedAt ?? null) !== (after?.contentUpdatedAt ?? null)) return [...a]
  return []
}

export function indexNowBody(site: string, key: string, urls: string[]) {
  const host = new URL(site).host
  return { host, key, keyLocation: `${site}/${key}.txt`, urlList: urls.slice(0, INDEXNOW_MAX_URLS) }
}

type Logger = { info?: (msg: string) => void; error: (msg: string) => void }

/** Qayta urinish arziydigan javob: 429 yoki 5xx (4xx — kalit/URL xatosi, qayta urinish foydasiz). */
const retryable = (status: number) => status === 429 || status >= 500

/** Barcha endpoint’larga yuboradi (tarmoq xatosi, 429, 5xx bo‘lsa bir marta qayta urinadi); hech qachon xato tashlamaydi. */
export async function submitIndexNow(
  site: string,
  urls: string[],
  opts: { key: string; fetchImpl?: typeof fetch; timeoutMs?: number; logger?: Logger; endpoints?: string[]; retries?: number; retryDelayMs?: number },
): Promise<void> {
  if (!urls.length) return
  const logger = opts.logger ?? console
  const doFetch = opts.fetchImpl ?? fetch
  const retries = opts.retries ?? 1
  const body = JSON.stringify(indexNowBody(site, opts.key, urls))
  await Promise.all(
    (opts.endpoints ?? INDEXNOW_ENDPOINTS).map(async (endpoint) => {
      for (let attempt = 0; attempt <= retries; attempt++) {
        if (attempt) await new Promise((r) => setTimeout(r, opts.retryDelayMs ?? 30_000))
        const last = attempt === retries
        try {
          const res = await doFetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
            body,
            signal: AbortSignal.timeout(opts.timeoutMs ?? INDEXNOW_TIMEOUT_MS),
          })
          if (res.ok) {
            logger.info?.(`[indexnow] ${endpoint}: ${res.status}, ${urls.length} URL`)
            return
          }
          logger.error(`[indexnow] ${endpoint}: HTTP ${res.status}${!last && retryable(res.status) ? ', qayta urinish' : ''}`)
          if (!retryable(res.status)) return
        } catch (err) {
          logger.error(`[indexnow] ${endpoint}: ${err instanceof Error ? err.message : String(err)}${last ? '' : ', qayta urinish'}`)
        }
      }
    }),
  )
}

/** Fon rejimida yuborish (kutilmaydi). */
export function pingIndexNow(site: string, urls: string[], opts: Parameters<typeof submitIndexNow>[2]): void {
  void submitIndexNow(site, urls, opts).catch(() => undefined)
}
