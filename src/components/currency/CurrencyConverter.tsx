'use client'

import { useState } from 'react'

import { formatNumber } from '@/lib/format'
import type { Locale } from '@/lib/i18n'

type Labels = { title: string; amount: string; invalid: string; note: string; invertUzs: string; invertCode: string }

/** V26 p12fxConverter: MB rasmiy kursi bo‘yicha konverter (brauzerda hisoblaydi, hech narsa yuborilmaydi). */
export function CurrencyConverter({ locale, code, rate, labels }: { locale: Locale; code: string; rate: number; labels: Labels }) {
  const [amount, setAmount] = useState('100')
  const [reverse, setReverse] = useState(false)
  const value = Number(amount.replace(/\s/g, '').replace(',', '.'))
  const valid = Number.isFinite(value) && value >= 0 && value <= 1e15
  const result = reverse ? value / rate : value * rate
  const from = reverse ? 'UZS' : code
  return (
    <section className="p12-fx-converter" aria-labelledby="p12-fx-converter-title">
      <h2 id="p12-fx-converter-title">{labels.title}</h2>
      <label htmlFor="p12-fx-amount">
        {labels.amount}
        <span data-fx-from="">{from}</span>
      </label>
      <input
        id="p12-fx-amount"
        type="text"
        inputMode="decimal"
        value={amount}
        autoComplete="off"
        aria-invalid={String(!valid) as 'true' | 'false'}
        onChange={(e) => setAmount(e.target.value)}
      />
      <output id="p12-fx-convert-result" className="p12-fx-convert-result" htmlFor="p12-fx-amount" aria-live="polite">
        {valid ? `${formatNumber(result, locale, result > 0 && result < 1 ? 4 : 2)} ${reverse ? code : 'UZS'}` : labels.invalid}
      </output>
      <button type="button" className="p12-fx-invert" data-fx-invert="" onClick={() => setReverse((r) => !r)}>
        {reverse ? labels.invertUzs : labels.invertCode}
      </button>
      <p className="p12-fx-note">{labels.note}</p>
    </section>
  )
}
