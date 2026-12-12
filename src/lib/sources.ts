/**
 * Manbalar va faktlar (PLAN.md 12.3 PR 8, addendum 4.3): sof funksiyalar.
 * Hook, migratsiya va seed bir xil qoidadan foydalanadi (src/lib/source-refs.ts, src/migrations/*_sources_facts.ts).
 */

export const sourceKinds = ['primary', 'secondary'] as const
export type SourceKind = (typeof sourceKinds)[number]

export const sourceTypes = ['regulator', 'government', 'bank', 'company', 'statistics', 'media', 'research', 'other'] as const
export type SourceType = (typeof sourceTypes)[number]

export const claimTypes = ['fact', 'calculation', 'estimate', 'forecast'] as const
export type ClaimType = (typeof claimTypes)[number]

/**
 * URL’ni solishtirish uchun bir xil ko‘rinishga keltiradi: chetdagi bo‘shliqlar, sxema va host registri,
 * yo‘l oxiridagi “/” (query va # saqlanadi). Bo‘sh qiymat → ''.
 */
export function normalizeUrl(input: string | null | undefined): string {
  const s = String(input ?? '').trim()
  if (!s) return ''
  const m = /^([a-z][a-z0-9+.-]*:\/\/)([^/?#]*)([^?#]*)(.*)$/i.exec(s)
  if (!m) return s.replace(/\/+$/, '')
  const [, scheme, host, path, rest] = m
  return `${scheme.toLowerCase()}${host.toLowerCase()}${path.replace(/\/+$/, '')}${rest}`
}

/** URL hosti, “www.”siz va kichik harfda; URL bo‘lmasa — ''. */
export function hostOf(url: string | null | undefined): string {
  const m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/?#]*@)?([^/?#:]+)/i.exec(String(url ?? '').trim())
  return m ? m[1].toLowerCase().replace(/^www\./, '').replace(/\.$/, '') : ''
}

/** host shu domen yoki uning subdomeni (masalan, my.gov.uz → gov.uz). */
export function hostMatches(host: string, domain: string): boolean {
  const d = domain.toLowerCase().replace(/^www\./, '')
  return !!host && !!d && (host === d || host.endsWith(`.${d}`))
}

/** Rasmiy (birlamchi) manba domenlari va ularning turi. */
export const PRIMARY_DOMAINS: ReadonlyArray<{ domain: string; type: SourceType }> = [
  { domain: 'cbu.uz', type: 'regulator' },
  { domain: 'lex.uz', type: 'government' },
  { domain: 'gov.uz', type: 'government' },
  { domain: 'president.uz', type: 'government' },
  { domain: 'stat.uz', type: 'statistics' },
]

/**
 * Birlamchi / ikkilamchi taxmini: ma’lum rasmiy domenlar yoki tashkilotning o‘z sayti (orgDomains — Organizations.website)
 * birlamchi; qolgani ikkilamchi. Muharrir keyin qo‘lda o‘zgartira oladi.
 */
export function classifySource(url: string | null | undefined, orgDomains: ReadonlyArray<string | null | undefined> = []): { kind: SourceKind; sourceType: SourceType; orgIndex: number } {
  const host = hostOf(url)
  // Tashkilot sayti: rasmiy domen bo‘lsa ham manba egasi sifatida bog‘lanadi (masalan, cbu.uz → Markaziy bank).
  const orgIndex = host
    ? orgDomains.findIndex((d) => {
        const h = hostOf(d) || hostOf(`https://${String(d ?? '').trim()}`)
        return !!h && hostMatches(host, h)
      })
    : -1
  const known = PRIMARY_DOMAINS.find((p) => hostMatches(host, p.domain))
  if (known) return { kind: 'primary', sourceType: known.type, orgIndex }
  if (orgIndex >= 0) return { kind: 'primary', sourceType: 'company', orgIndex }
  return { kind: 'secondary', sourceType: 'other', orgIndex: -1 }
}

/**
 * Eski claimType qiymatlari (fact | opinion | estimate | statement) → yangi to‘plam (fact | calculation | estimate | forecast).
 * “Fikr” → ekspert bahosi (estimate); “Kompaniya bayonoti” → manbaga tayangan fakt (fact). Bo‘sh qiymat bo‘sh qoladi.
 */
export function mapLegacyClaimType(v: string | null | undefined): ClaimType | null {
  if (v == null || v === '') return null
  if ((claimTypes as readonly string[]).includes(v)) return v as ClaimType
  if (v === 'opinion') return 'estimate'
  return 'fact'
}

/** Orqaga (migratsiya down): yangi qiymatlar eski to‘plamga. Asl eski qiymat zaxirada bo‘lsa, u ustun. */
export function mapClaimTypeToLegacy(v: string | null | undefined): 'fact' | 'opinion' | 'estimate' | 'statement' | null {
  if (v == null || v === '') return null
  if (v === 'forecast' || v === 'estimate') return 'estimate'
  if (v === 'opinion' || v === 'statement') return v
  return 'fact'
}

/** Manba hujjati uchun ro‘yxatdagi nom: “Nashr — Hujjat” yoki “Nashr — host/yo‘l”. */
export function sourceDisplayName(name: string | null | undefined, title: string | null | undefined, url: string | null | undefined): string {
  const n = String(name ?? '').trim()
  const t = String(title ?? '').trim()
  const u = normalizeUrl(url).replace(/^[a-z][a-z0-9+.-]*:\/\/(www\.)?/i, '')
  const tail = t || u
  return n && tail ? `${n} — ${tail}` : n || tail
}
