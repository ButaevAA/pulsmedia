'use client'

import { useField } from '@payloadcms/ui'
import type { JSONFieldClientComponent } from 'payload'

import type { Issue, Readiness } from '../../lib/readiness'

const STATUS: Record<Readiness['status'], { label: string; color: string; hint: string }> = {
  ready: { label: 'Tayyor', color: '#1f7a4d', hint: 'Nashr qilish mumkin.' },
  review: { label: 'Tekshirish kerak', color: '#a86a00', hint: 'Nashr bloklanmaydi, lekin ogohlantirishlarni ko‘rib chiqing.' },
  fix: { label: 'Tuzatish kerak', color: '#b42318', hint: 'Quyidagilar tuzatilmaguncha nashr qilib bo‘lmaydi.' },
}

const List = ({ title, items, color }: { title: string; items: Issue[]; color: string }) =>
  items.length ? (
    <div style={{ marginTop: 12 }}>
      <strong style={{ color }}>{title}</strong>
      <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
        {items.map((i, n) => (
          <li key={n}>
            {i.locale ? <code style={{ marginRight: 6 }}>{i.locale.toUpperCase()}</code> : null}
            {i.message}
          </li>
        ))}
      </ul>
    </div>
  ) : null

/** "Nashrga tayyorlik" yorlig‘i: server tekshiruvi natijasini o‘qiladigan ko‘rinishda chiqaradi. */
export const ReadinessField: JSONFieldClientComponent = ({ path }) => {
  const { value } = useField<(Readiness & { checkedAt?: string }) | null>({ path })
  if (!value || !value.status) {
    return <p style={{ opacity: 0.7 }}>Material hali saqlanmagan. Saqlaganingizdan keyin tekshiruv natijasi shu yerda chiqadi.</p>
  }
  const s = STATUS[value.status]
  return (
    <div style={{ border: `1px solid ${s.color}`, borderRadius: 8, padding: 16, marginBottom: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ background: s.color, color: '#fff', borderRadius: 999, padding: '2px 12px', fontWeight: 600 }}>{s.label}</span>
        <span>{s.hint}</span>
      </div>
      <p style={{ margin: '10px 0 0' }}>
        Nashr qilinadigan tillar: <strong>{value.publishLocales?.length ? value.publishLocales.map((l) => l.toUpperCase()).join(', ') : 'yo‘q'}</strong>
        {value.checkedAt ? <span style={{ opacity: 0.7 }}> · tekshirildi {new Date(value.checkedAt).toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent' })}</span> : null}
      </p>
      <List title="To‘suvchi muammolar" items={value.blocking ?? []} color={STATUS.fix.color} />
      <List title="Ogohlantirishlar" items={value.warnings ?? []} color={STATUS.review.color} />
    </div>
  )
}
