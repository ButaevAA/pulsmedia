import type { ReactNode } from 'react'

import { Icon } from '@/components/Icon'
import { getDictionary } from '@/lib/dictionaries'
import type { Locale } from '@/lib/i18n'
import { TELEGRAM_URL } from '@/lib/routes'

/**
 * V26 info(page) shabloni (Tahririy siyosat, Aloqa): sarlavha, ikki xatboshi va Telegram tugmasi.
 * V26 har doim kamida ikkita <p> chiqaradi (Aloqa’da ikkinchisi bo‘sh) — balandlik bir xil bo‘lishi uchun shunday qoldirilgan.
 */
export function InfoPage({
  locale,
  kicker,
  title,
  lead,
  paragraphs,
  code,
  children,
}: {
  locale: Locale
  kicker: string
  title: string
  lead?: string | null
  paragraphs: string[]
  /** Ixtiyoriy kod misollari (Dasturchilar sahifasi): xatboshilardan keyin; berilmasa hech narsa chiqmaydi. */
  code?: string[]
  children?: ReactNode
}) {
  const t = getDictionary(locale)
  const ps = [...paragraphs]
  while (ps.length < 2) ps.push('')
  return (
    <section style={{ maxWidth: 760, margin: 'auto' }}>
      {children}
      <div className="v5-pagehead">
        <div>
          <div className="v5-kicker">{kicker}</div>
          <h1>{title}</h1>
          <p>{lead}</p>
        </div>
      </div>
      <div className="v5-read-body">
        {ps.map((text, i) => (
          <p key={i}>{text}</p>
        ))}
        {code?.map((c, i) => (
          // V26 dagi mavjud gorizontal aylantirish o‘rami (yangi CSS yo‘q): uzun buyruq sahifani kengaytirmaydi.
          <div className="v5-table-wrap" key={`code-${i}`}>
            <pre>
              <code>{c}</code>
            </pre>
          </div>
        ))}
      </div>
      <div className="v5-space">
        <a className="v5-btn v5-btn-primary" href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" data-channel="" data-p7-placement="page_cta" aria-label={t.telegramJoin}>
          <Icon name="send" />
          <span>{t.telegramJoin}</span>
        </a>
      </div>
    </section>
  )
}
