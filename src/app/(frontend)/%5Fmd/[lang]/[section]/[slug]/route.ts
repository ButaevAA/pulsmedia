import { createHash } from 'node:crypto'

import { getArticle, sectionOf } from '@/lib/articles'
import { isLocale } from '@/lib/i18n'
import { articleToMarkdown } from '@/lib/markdown'
import { articleHref, sectionKeyForSegment } from '@/lib/routes'

/**
 * Maqolaning Markdown ko‘rinishi (ichki marshrut /_md/{til}/{bo‘lim}/{slug}/).
 * Faqat proxy.ts orqali ochiladi: maqola URL’iga `Accept: text/markdown` bilan kelgan so‘rov shu yerga
 * ichki rewrite qilinadi (URL o‘zgarmaydi). Tashqaridan /_md/... → proxy 404 beradi.
 */
export const dynamic = 'force-dynamic'

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://pulsnotes.uz').replace(/\/+$/, '')

const CACHE_CONTROL = 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400'

function decode(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

function notFound() {
  return new Response('Not found\n', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', Vary: 'Accept', 'Cache-Control': 'no-store' } })
}

function etagMatches(header: string | null, etag: string): boolean {
  if (!header) return false
  if (header.trim() === '*') return true
  return header.split(',').some((t) => t.trim().replace(/^W\//, '') === etag)
}

export async function GET(request: Request, { params }: { params: Promise<{ lang: string; section: string; slug: string }> }) {
  const { lang, section, slug } = await params
  if (!isLocale(lang)) return notFound()
  const key = sectionKeyForSegment(lang, decode(section))
  if (!key) return notFound()
  const article = await getArticle(lang, key, decode(slug))
  if (!article) return notFound()

  const canonical = SITE + articleHref(lang, sectionOf(article)?.key, article.slug)
  // ArticleView premium matnni ham to‘liq ko‘rsatadi (PREMIUM_GATED_SELECTOR = null) — Markdown ham shunday.
  const body = articleToMarkdown(article, lang, { siteUrl: SITE, gated: false })
  const etag = `"${createHash('sha256').update(body).digest('base64url').slice(0, 32)}"`
  const headers = {
    Vary: 'Accept',
    ETag: etag,
    'Cache-Control': CACHE_CONTROL,
    Link: `<${canonical}>; rel="canonical"`,
    'Content-Location': canonical,
  }
  if (etagMatches(request.headers.get('if-none-match'), etag)) return new Response(null, { status: 304, headers })
  return new Response(body, { status: 200, headers: { ...headers, 'Content-Type': 'text/markdown; charset=utf-8' } })
}
