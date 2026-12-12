import { buildLlmsTxt, textResponse } from '@/lib/feeds'
import { llmsInput } from '@/lib/feeds-data'

export const dynamic = 'force-dynamic'

/** /llms.txt: nashrning qisqa tavsifi va asosiy sahifalar (CMS’dan). Majburiy standart emas (PLAN.md 7). */
export async function GET() {
  return textResponse(buildLlmsTxt(await llmsInput()), 'text/markdown')
}
