import type { Media } from '@/payload-types'

/** Media fayli manzili: nisbiy yo‘l (serverURL / port farqidan qat’i nazar ishlaydi). */
export const mediaSrc = (filename: string | null | undefined) => (filename ? `${process.env.NEXT_PUBLIC_MEDIA_BASE || '/api/media/file'}/${encodeURIComponent(filename)}` : '')

/** Media → <img> (V26: width=1200 height=800, decoding=async). */
export function CoverImage({ media, alt, eager = false }: { media: Media; alt: string; eager?: boolean }) {
  const sizes = media.sizes ?? {}
  const srcSet = [sizes.card, sizes.feature]
    .filter((s): s is { filename: string; width: number } => !!s?.filename && !!s.width)
    .map((s) => `${mediaSrc(s.filename)} ${s.width}w`)
    .join(', ')
  return (
    <img
      src={mediaSrc(media.filename)}
      srcSet={srcSet || undefined}
      sizes={srcSet ? '(max-width: 760px) 100vw, 760px' : undefined}
      alt={alt}
      width={1200}
      height={800}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  )
}
