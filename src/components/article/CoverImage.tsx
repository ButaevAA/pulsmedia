import { preload } from 'react-dom'

import type { Media } from '@/payload-types'

/** Media fayli manzili: nisbiy yo‘l (serverURL / port farqidan qat’i nazar ishlaydi). */
export const mediaSrc = (filename: string | null | undefined) => (filename ? `${process.env.NEXT_PUBLIC_MEDIA_BASE || '/api/media/file'}/${encodeURIComponent(filename)}` : '')

type Variant = { filename?: string | null; width?: number | null; mimeType?: string | null }
const isModern = (v: Variant) => /image\/(webp|avif)/.test(v.mimeType ?? '')
const SIZES = '(max-width: 760px) 100vw, 760px'

/**
 * srcset: card (640) va katta variant. Asl fayl yuklashda WebP’ga o‘tkaziladi, o‘lchamlar esa manba formatida
 * qolishi mumkin (JPG yuklangan eski muqovalar). Shunday holda katta variant sifatida JPG `feature` o‘rniga
 * WebP asl fayl beriladi: ko‘rinish bir xil, bayt kamroq.
 */
function srcSetOf(media: Media): string {
  const sizes = media.sizes ?? {}
  const original: Variant = { filename: media.filename, width: media.width, mimeType: media.mimeType }
  const feature = sizes.feature as Variant | undefined
  const big = feature?.filename && !isModern(feature) && isModern(original) && original.width ? original : feature
  return [sizes.card as Variant | undefined, big]
    .filter((s): s is Variant & { filename: string; width: number } => !!s?.filename && !!s.width)
    .map((s) => `${mediaSrc(s.filename)} ${s.width}w`)
    .join(', ')
}

/**
 * Media → <img> (V26: width=1200 height=800, decoding=async).
 * `priority` — sahifaning asosiy rasmi (LCP): yuqori ustuvorlik va <head>da preload, brauzer uni CSS’dan keyin emas, darhol so‘raydi.
 */
export function CoverImage({ media, alt, eager = false, priority = false }: { media: Media; alt: string; eager?: boolean; priority?: boolean }) {
  const srcSet = srcSetOf(media)
  const src = mediaSrc(media.filename)
  if (priority && src) {
    preload(src, { as: 'image', fetchPriority: 'high', ...(srcSet ? { imageSrcSet: srcSet, imageSizes: SIZES } : {}) })
  }
  return (
    <img
      src={src}
      srcSet={srcSet || undefined}
      sizes={srcSet ? SIZES : undefined}
      alt={alt}
      width={1200}
      height={800}
      loading={eager || priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : undefined}
    />
  )
}
