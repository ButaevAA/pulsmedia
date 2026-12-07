/**
 * ASCII slug (PLAN.md 7.1 / T10). O‘zbek lotin apostroflari va rus kirill yozuvi transliteratsiya qilinadi.
 */
const ru: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
  // o‘zbek kirill
  ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[ʻʼ‘’`'ʻʼ]/g, '') // o‘ → o, g‘ → g, tutuq belgisi
    .replace(/[а-яёўқғҳ]/g, (c) => ru[c] ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' va ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 96)
    .replace(/-+$/g, '')
}
