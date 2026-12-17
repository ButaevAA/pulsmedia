/** Nashr API’si ruxsatlari (SEC-01). Har amal serverda alohida tekshiriladi. */
export const EDITORIAL_SCOPES = ['media:write', 'articles:read', 'articles:draft:write', 'articles:publish'] as const
export type EditorialScope = (typeof EDITORIAL_SCOPES)[number]

export const isScope = (v: unknown): v is EditorialScope => typeof v === 'string' && (EDITORIAL_SCOPES as readonly string[]).includes(v)

export const hasScope = (scopes: readonly string[] | null | undefined, need: EditorialScope) => !!scopes?.includes(need)
