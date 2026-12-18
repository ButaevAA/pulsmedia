/**
 * Markdown xavfsizligi (SEC-02): matn Lexical’ga aylantiriladi va saytda React orqali (escape bilan) chiqadi,
 * lekin xom HTML va xavfli havola sxemalari umuman qabul qilinmaydi — aniq 422 bilan.
 * Sof modul (unit testlar).
 */
export type MarkdownIssue = { code: 'html_not_allowed' | 'unsafe_link' | 'h1_not_allowed'; message: string }

/** Kod bloklari va inline kod ichidagi matn tekshirilmaydi (u yerda `<` oddiy belgi). */
function stripCode(md: string): string {
  return md
    .replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, '')
    .replace(/`[^`\n]*`/g, '')
}

const SAFE_URL = /^(https?:\/\/|mailto:|\/(?!\/)|#)/i

export function markdownIssues(md: string): MarkdownIssue[] {
  const issues: MarkdownIssue[] = []
  const text = stripCode(md)
  // Xom HTML teglari va izohlar: <tag ...>, </tag>, <!-- -->, <!DOCTYPE>. Avtohavola <https://…> va <a@b.c> mumkin.
  const tags = text.match(/<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>|<!--[\s\S]*?-->|<![A-Za-z][^>]*>|<\?[\s\S]*?\?>/g) ?? []
  const htmlTags = tags.filter((t) => !/^<(https?:\/\/|mailto:)[^\s>]+>$/i.test(t) && !/^<[^\s@<>]+@[^\s@<>]+>$/.test(t))
  if (htmlTags.length) issues.push({ code: 'html_not_allowed', message: `Raw HTML is not allowed in Markdown (found ${htmlTags[0]!.slice(0, 40)}).` })
  // Inline havolalar va rasmlar: [matn](url "title"), shuningdek havola ta’riflari [id]: url
  const urls = [
    ...[...text.matchAll(/\]\(\s*<?([^)\s>]*)>?(?:\s+["'(][^)]*)?\)/g)].map((m) => m[1]!),
    ...[...text.matchAll(/^\s{0,3}\[[^\]]+\]:\s*<?(\S+?)>?(?:\s|$)/gm)].map((m) => m[1]!),
    ...[...text.matchAll(/<([a-z][a-z0-9+.-]*:[^\s>]*)>/gi)].map((m) => m[1]!),
  ]
  const bad = urls.find((u) => !SAFE_URL.test(u.trim()))
  if (bad !== undefined) issues.push({ code: 'unsafe_link', message: `Only http(s), mailto, relative (/…) and #anchor links are allowed (found “${bad.slice(0, 60)}”).` })
  if (/!\[[^\]]*\]\(/.test(text)) issues.push({ code: 'html_not_allowed', message: 'Images inside the body are not supported; use the cover image (cover_media_id).' })
  if (/^#\s/m.test(text)) issues.push({ code: 'h1_not_allowed', message: 'Do not use H1 (“# …”) in the body: the page H1 is the title. Start sections with “## …”.' })
  return issues
}
