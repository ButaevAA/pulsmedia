'use client'

import { useState } from 'react'

const KEY = 'puls:newsletters'

/**
 * V26 newsletter(): email tanlovi hozircha shu brauzerda saqlanadi.
 * Email yuborish xizmati ulanganda shu forma serverga yuboradi.
 */
export function NewsletterForm({ kind, labels }: { kind: string; labels: { email: string; submit: string; saved: string } }) {
  const [status, setStatus] = useState('')
  return (
    <>
      <form
        data-newsletter={kind}
        onSubmit={(e) => {
          e.preventDefault()
          const email = String(new FormData(e.currentTarget).get('email') || '').trim()
          try {
            const list = JSON.parse(localStorage.getItem(KEY) || '[]') as Array<{ email: string; kind: string }>
            if (!list.some((n) => n.email === email && n.kind === kind)) list.push({ email, kind })
            localStorage.setItem(KEY, JSON.stringify(list))
          } catch {}
          setStatus(labels.saved)
        }}
      >
        <label className="v5-field" style={{ flex: 1 }}>
          {labels.email}
          <input className="v5-input" type="email" name="email" placeholder="email@example.com" required autoComplete="email" />
        </label>
        <button type="submit" className="v5-btn v5-btn-primary" style={{ alignSelf: 'end' }}>
          {labels.submit}
        </button>
      </form>
      <div className="v5-feedback-line" data-subscribe-status="">
        {status}
      </div>
    </>
  )
}
