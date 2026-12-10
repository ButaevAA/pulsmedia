/** Sayt cache’ini yangilash (bosh sahifa, mavzular): butun tildagi sahifalar qayta yig‘iladi. */
export async function revalidateSite(): Promise<void> {
  try {
    const { revalidatePath } = await import('next/cache')
    revalidatePath('/', 'layout')
  } catch {
    // Next.js tashqarisida (CLI, seed) cache yo‘q.
  }
}
