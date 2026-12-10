'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

/** Mavzular qatoridagi havola; V26: valyuta sahifasida “Valyuta kurslari” aria-current="page" oladi. */
export function ContextTopicLink({ href, activePrefix, children }: { href: string; activePrefix?: string; children: React.ReactNode }) {
  const pathname = usePathname()
  const current = activePrefix && pathname?.startsWith(activePrefix) ? 'page' : undefined
  return (
    <Link href={href} aria-current={current}>
      {children}
    </Link>
  )
}
