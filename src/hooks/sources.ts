import type { CollectionBeforeChangeHook, CollectionBeforeValidateHook } from 'payload'

import { isolatedReq } from '../lib/isolated-req'
import { linkArticleSources } from '../lib/source-refs'
import { normalizeUrl, sourceDisplayName } from '../lib/sources'

/**
 * Material: sources[] / facts[] qatorlarida URL bor, ref yo‘q bo‘lsa — `sources` hujjatini topadi yoki yaratadi.
 * Autosave’da ishlamaydi (yarim yozilgan URL’lar uchun keraksiz manba yaratilmasin); oddiy saqlash va nashrda ishlaydi.
 */
export const articleSourceRefsBeforeChange: CollectionBeforeChangeHook = async ({ data, req }) => {
  const autosave = String((req.query as Record<string, unknown> | undefined)?.autosave ?? '') === 'true'
  if (autosave || !data) return data
  await linkArticleSources(req.payload, data, isolatedReq(req))
  return data
}

/** Manba: URL normalizatsiyasi (yagona kalit) va ro‘yxatdagi nom. */
export const sourceBeforeValidate: CollectionBeforeValidateHook = ({ data, originalDoc }) => {
  if (!data) return data
  if (typeof data.url === 'string') data.url = normalizeUrl(data.url)
  const name = data.name ?? originalDoc?.name
  const title = data.title !== undefined ? data.title : originalDoc?.title
  const url = data.url ?? originalDoc?.url
  data.displayName = sourceDisplayName(name, title, url)
  return data
}
