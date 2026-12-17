/** Surat metama’lumotini tekshirish (sof modul, unit testlar): multipart maydonlari yoki JSON obyekti. */
import type { FieldError } from './errors'
import { isDate, isHttpUrl, LANGS, type Lang } from './validate'

const RIGHTS = ['own', 'licensed', 'press', 'cc'] as const
const KINDS = ['event_photo', 'archive_photo'] as const

export type MediaMeta = {
  source_url: string
  credit: string
  image_kind: (typeof KINDS)[number]
  alt: Record<Lang, string>
  caption: Partial<Record<Lang, string>>
  rights: (typeof RIGHTS)[number]
  provenance: { checked_by: string | null; checked_at: string | null; usage_basis: string | null }
}

const s = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim() : undefined)

/** Metama’lumotni tekshirish (multipart maydonlari yoki JSON obyektidan normallashtirilgan). */
export function parseMediaMeta(raw: Record<string, unknown>): { value?: MediaMeta; errors: FieldError[] } {
  const errors: FieldError[] = []
  const e = (field: string, code: string, message: string, locale?: Lang) => errors.push({ field, code, message, ...(locale ? { locale } : {}) })
  const sourceUrl = s(raw.source_url)
  if (!isHttpUrl(sourceUrl)) e('source_url', 'required', 'source_url must be the absolute http(s) URL of the page or file the photo comes from.')
  const credit = s(raw.credit)
  if (!credit) e('credit', 'required', 'credit is required (author / organisation, licence).')
  else if (credit.length > 300) e('credit', 'too_long', 'At most 300 characters.')
  const kind = raw.image_kind
  if (!(KINDS as readonly unknown[]).includes(kind)) e('image_kind', 'invalid_value', 'image_kind must be event_photo or archive_photo.')
  const alt = {} as Record<Lang, string>
  const caption: Partial<Record<Lang, string>> = {}
  const altIn = (raw.alt && typeof raw.alt === 'object' ? raw.alt : {}) as Record<string, unknown>
  const capIn = (raw.caption && typeof raw.caption === 'object' ? raw.caption : {}) as Record<string, unknown>
  for (const l of LANGS) {
    const a = s(altIn[l])
    if (!a) e(`alt.${l}`, 'required', 'Alt text is required in uz, ru and en.', l)
    else if (a.length > 300) e(`alt.${l}`, 'too_long', 'At most 300 characters.', l)
    else alt[l] = a
    const c = s(capIn[l])
    if (c && c.length > 500) e(`caption.${l}`, 'too_long', 'At most 500 characters.', l)
    else if (c) caption[l] = c
  }
  const rights = raw.rights === undefined || raw.rights === '' ? 'licensed' : raw.rights
  if (!(RIGHTS as readonly unknown[]).includes(rights)) e('rights', 'invalid_value', `rights must be one of ${RIGHTS.join(', ')}.`)
  const prov = (raw.provenance && typeof raw.provenance === 'object' ? raw.provenance : {}) as Record<string, unknown>
  const checkedAt = s(prov.checked_at)
  if (checkedAt && !isDate(checkedAt) && Number.isNaN(Date.parse(checkedAt))) e('provenance.checked_at', 'invalid_date', 'Must be an ISO date or date-time.')
  const checkedBy = s(prov.checked_by)
  const usage = s(prov.usage_basis)
  if (checkedBy && checkedBy.length > 200) e('provenance.checked_by', 'too_long', 'At most 200 characters.')
  if (usage && usage.length > 1000) e('provenance.usage_basis', 'too_long', 'At most 1000 characters.')
  if (raw.is_ai_generated === true || raw.is_ai_generated === 'true') e('is_ai_generated', 'ai_image_not_allowed', 'AI-generated images are not accepted by this API: upload a real photo.')
  if (errors.length) return { errors }
  return {
    errors,
    value: {
      source_url: sourceUrl!,
      credit: credit!,
      image_kind: kind as MediaMeta['image_kind'],
      alt,
      caption,
      rights: rights as MediaMeta['rights'],
      provenance: { checked_by: checkedBy || null, checked_at: checkedAt ? new Date(checkedAt).toISOString() : null, usage_basis: usage || null },
    },
  }
}

/** multipart maydonlari: alt_uz, caption_ru, provenance_checked_by … → parseMediaMeta kirishi. */
export function metaFromForm(form: FormData): Record<string, unknown> {
  const g = (k: string) => {
    const v = form.get(k)
    return typeof v === 'string' ? v : undefined
  }
  return {
    source_url: g('source_url'),
    credit: g('credit'),
    image_kind: g('image_kind'),
    rights: g('rights'),
    is_ai_generated: g('is_ai_generated'),
    alt: Object.fromEntries(LANGS.map((l) => [l, g(`alt_${l}`)])),
    caption: Object.fromEntries(LANGS.map((l) => [l, g(`caption_${l}`)])),
    provenance: { checked_by: g('provenance_checked_by'), checked_at: g('provenance_checked_at'), usage_basis: g('provenance_usage_basis') },
  }
}

