/** Qidiruv normallashtirishi (V26 norm(), PLAN.md T10): kirill → lotin, o‘ / o' / oʻ bir xil, diakritika va tinish belgilari olib tashlanadi. */
const cyMap: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh',
  ъ: '', ь: '', ы: 'i', э: 'e', ю: 'yu', я: 'ya', қ: 'q', ғ: 'g', ҳ: 'h', ў: 'o',
}

export function norm(s: unknown): string {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[а-яёқғҳў]/g, (c) => cyMap[c] ?? c)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’ʻʼ`'"ʹ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
