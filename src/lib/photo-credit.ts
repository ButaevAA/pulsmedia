/**
 * Rasm osti (caption) ichidagi litsenziya va manba nomlarini havolaga aylantirish.
 * Kredit formati: “Muallif / Sayt · Litsenziya (litsenziya-URL) · manba-URL”
 * (masalan Wikimedia Commons CC BY suratlari). Caption matni o‘zgarmaydi, faqat havola qo‘shiladi.
 */
export type CaptionPart = { text: string; href?: string }

export function parseCredit(credit?: string | null): { site?: string; licenseLabel?: string; licenseUrl?: string; sourceUrl?: string } {
  if (!credit) return {}
  const parts = credit.split(' · ').map((p) => p.trim())
  const out: ReturnType<typeof parseCredit> = {}
  const author = parts[0] ?? ''
  if (author.includes(' / ')) out.site = author.split(' / ').pop()!.trim()
  for (const p of parts.slice(1)) {
    const lic = p.match(/^(.+?)\s*\((https?:\/\/[^\s)]+)\)$/)
    if (lic) {
      out.licenseLabel = lic[1]!.trim()
      out.licenseUrl = lic[2]
    } else if (/^https?:\/\/\S+$/.test(p)) out.sourceUrl = p
  }
  return out
}

export function captionParts(caption: string, credit?: string | null): CaptionPart[] {
  const c = parseCredit(credit)
  const links: { text: string; href: string }[] = []
  if (c.site && c.sourceUrl) links.push({ text: c.site, href: c.sourceUrl })
  if (c.licenseLabel && c.licenseUrl) links.push({ text: c.licenseLabel, href: c.licenseUrl })
  let parts: CaptionPart[] = [{ text: caption }]
  for (const l of links) {
    const next: CaptionPart[] = []
    let done = false
    for (const p of parts) {
      const i = p.href || done ? -1 : p.text.lastIndexOf(l.text)
      if (i < 0) {
        next.push(p)
        continue
      }
      if (i > 0) next.push({ text: p.text.slice(0, i) })
      next.push({ text: l.text, href: l.href })
      if (i + l.text.length < p.text.length) next.push({ text: p.text.slice(i + l.text.length) })
      done = true
    }
    parts = next
  }
  return parts
}
