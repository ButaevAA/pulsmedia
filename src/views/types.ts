import type { Locale } from '@/lib/i18n'

/** [section] marshrutidagi bitta bo‘lakli sahifa (/uz/mavzular/). */
export type ViewProps = { locale: Locale; searchParams: Record<string, string | string[] | undefined> }
/** [section]/[slug] marshrutidagi sahifa (/uz/mavzu/islomiy-moliya/). */
export type SlugViewProps = ViewProps & { slug: string }
