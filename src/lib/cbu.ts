/**
 * O‘zbekiston Markaziy banki rasmiy kurslari (cbu.uz JSON).
 * Manba: https://cbu.uz/uz/arkhiv-kursov-valyut/veb-masteram/
 * Xato bo‘lsa null qaytadi: eski yoki soxta kurs “joriy” deb ko‘rsatilmaydi.
 */
export type CbuRate = {
  code: 'USD' | 'EUR' | 'RUB'
  rate: number
  diff: number
  /** Kurs amal qiladigan sana (MB e’lon qilgan). */
  date: Date
}

export type CbuSnapshot = { rates: CbuRate[]; fetchedAt: Date; source: string }

const SOURCE = 'https://cbu.uz/uz/arkhiv-kursov-valyut/json/'
const WANTED = ['USD', 'EUR', 'RUB'] as const

type RawRate = { Ccy: string; Rate: string; Diff: string; Date: string }

/** "07.12.2026" → Date (Asia/Samarkand yarim tuni). */
export function parseCbuDate(value: string): Date | null {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value.trim())
  if (!m) return null
  return new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00+05:00`)
}

export function parseCbuResponse(data: unknown): CbuRate[] | null {
  if (!Array.isArray(data)) return null
  const rates: CbuRate[] = []
  for (const code of WANTED) {
    const row = (data as RawRate[]).find((r) => r?.Ccy === code)
    if (!row) return null
    const rate = Number(row.Rate)
    const diff = Number(row.Diff)
    const date = parseCbuDate(row.Date)
    if (!Number.isFinite(rate) || !Number.isFinite(diff) || !date) return null
    rates.push({ code, rate, diff, date })
  }
  return rates
}

export async function getCbuRates(): Promise<CbuSnapshot | null> {
  // Faqat test/vizual taqqoslash: V26 dagi kurslar (tashqi tarmoqsiz). Ishlab chiqarishda o‘rnatilmaydi.
  if (process.env.CBU_FIXTURE) {
    const { readFile } = await import('node:fs/promises')
    const rates = parseCbuResponse(JSON.parse(await readFile(process.env.CBU_FIXTURE, 'utf8')))
    return rates ? { rates, fetchedAt: new Date(), source: 'fixture' } : null
  }
  try {
    const res = await fetch(SOURCE, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(5000) })
    if (!res.ok) return null
    const rates = parseCbuResponse(await res.json())
    if (!rates) return null
    return { rates, fetchedAt: new Date(), source: SOURCE }
  } catch {
    return null
  }
}

/** Sana Asia/Samarkand bo‘yicha: "2026-12-01". */
const ymd = (date: Date) => new Date(date.getTime() + 5 * 3600 * 1000).toISOString().slice(0, 10)
/** Kurs sanasidan keyingi kun. */
const nextDay = (date: Date) => ymd(new Date(date.getTime() + 24 * 3600 * 1000))

/**
 * Keyingi sana uchun MB e’lon qilgan kurs (cbu.uz …/json/all/YYYY-MM-DD/). MB ertangi kursni
 * kun davomida e’lon qiladi; hali e’lon qilinmagan bo‘lsa API oxirgi kursni qaytaradi — unda null
 * (keyingi kun ustuni ko‘rsatilmaydi).
 */
export async function getCbuNextRates(current: CbuSnapshot | null): Promise<CbuRate[] | null> {
  if (!current?.rates.length) return null
  const today = current.rates[0].date
  const wanted = nextDay(today)
  let rates: CbuRate[] | null = null
  if (process.env.CBU_FIXTURE) {
    // Test: yonidagi “-next.json” fayli (masalan, cbu-v26-next.json), bo‘lmasa — ustun yo‘q.
    const { readFile } = await import('node:fs/promises')
    try {
      rates = parseCbuResponse(JSON.parse(await readFile(process.env.CBU_FIXTURE.replace(/\.json$/, '-next.json'), 'utf8')))
    } catch {
      return null
    }
  } else {
    try {
      const res = await fetch(`${SOURCE}all/${wanted}/`, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(5000) })
      if (!res.ok) return null
      rates = parseCbuResponse(await res.json())
    } catch {
      return null
    }
  }
  if (!rates || rates.some((r) => ymd(r.date) !== wanted)) return null
  return rates
}
