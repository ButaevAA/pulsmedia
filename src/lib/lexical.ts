/** Lexical JSON’dan oddiy matn (tayyorlik tekshiruvi, o‘qish vaqti, qidiruv uchun). */
type Node = { text?: string; children?: Node[]; type?: string }

export function lexicalToText(value: unknown): string {
  const root = (value as { root?: Node } | null)?.root
  if (!root) return ''
  const out: string[] = []
  const walk = (n: Node) => {
    if (typeof n.text === 'string') out.push(n.text)
    n.children?.forEach(walk)
    if (n.type === 'paragraph' || n.type === 'heading' || n.type === 'listitem') out.push('\n')
  }
  walk(root)
  return out.join('').replace(/\n{2,}/g, '\n').trim()
}

export function readingMinutes(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}
