/**
 * Lug‘at (GlossaryTerm, PLAN.md 11, addendum 5) — sof yordamchilar (vitest).
 * Atama faqat sloti va matni (atama + qisqa ta’rif) kiritilgan tilda mavjud; boshqa tillarda sahifa ham, hreflang ham yo‘q.
 */
import type { Locale } from './i18n'

export const GLOSSARY_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Slug tekshiruvi: ASCII kichik harf, raqam va chiziqcha. */
export function glossarySlugError(value: unknown): string | null {
  if (value == null || value === '') return null
  if (typeof value !== 'string' || !GLOSSARY_SLUG_RE.test(value)) return 'Slug faqat lotin kichik harflari, raqamlar va “-” dan iborat bo‘lsin (masalan: bnpl).'
  return null
}

type L<T> = Partial<Record<Locale, T | null>>
export type TermAllLocales = { term?: L<string> | null; slug?: L<string> | null; shortDefinition?: L<string> | null }

/** Atama mavjud tillar: slug, nom va qisqa ta’rif uchalasi bo‘lgan tillar. */
export function termLocales(doc: TermAllLocales, all: readonly Locale[]): Locale[] {
  return all.filter((l) => !!(doc.slug?.[l] && doc.term?.[l]?.trim() && doc.shortDefinition?.[l]?.trim()))
}

/** Barqaror entity kaliti (JSON-LD @id): asosiy til (uz) slugi, bo‘lmasa birinchi mavjud slug. */
export function termKey(doc: Pick<TermAllLocales, 'slug'>, all: readonly Locale[]): string | null {
  const slugs = doc.slug ?? {}
  return slugs.uz || all.map((l) => slugs[l]).find(Boolean) || null
}
