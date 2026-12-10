'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { notify } from '@/lib/toast'

/**
 * V26 #v6-digest-form: sana tanlanib, shu turdagi nashr ochiladi.
 * JS bo‘lmasa forma arxivga (tur + sana filtri bilan) yuboriladi.
 */
export function DigestDateForm({ date, base, archive, kind, labels }: { date: string; base: string; archive: string; kind: string; labels: { date: string; open: string } }) {
  const router = useRouter()
  return (
    <form
      id="v6-digest-form"
      className="v5-filters"
      action={archive}
      method="get"
      onSubmit={(e) => {
        e.preventDefault()
        const value = String(new FormData(e.currentTarget).get('date') || '')
        if (/^\d{4}-\d{2}-\d{2}$/.test(value)) router.push(`${base}${value}/`)
      }}
    >
      <label className="v5-field">
        {labels.date}
        <input className="v5-input" type="date" name="date" defaultValue={date} required />
      </label>
      <input type="hidden" name="kind" value={kind} />
      <button className="v5-btn" type="submit">
        {labels.open}
      </button>
    </form>
  )
}

export type AudioLabels = {
  listen: string
  stop: string
  unsupported: string
  paused: string
  resumed: string
  playing: string
  started: string
  ended: string
  stopped: string
  error: string
}

/** V26 play(): qurilmadagi ovoz (Web Speech API) bilan aynan shu nashr o‘qiladi; tashqi xizmat yo‘q. */
export function DigestAudio({ id, text, lang, labels }: { id: string; text: string; lang: string; labels: AudioLabels }) {
  const state = useRef<'stopped' | 'playing' | 'paused'>('stopped')
  const [status, setStatus] = useState('')

  useEffect(
    () => () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    },
    [],
  )

  const play = () => {
    if (!('speechSynthesis' in window)) {
      notify(labels.unsupported)
      return
    }
    const synth = window.speechSynthesis
    if (state.current === 'playing') {
      synth.pause()
      state.current = 'paused'
      notify(labels.paused)
      return
    }
    if (state.current === 'paused') {
      synth.resume()
      state.current = 'playing'
      notify(labels.resumed)
      return
    }
    synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = lang
    u.rate = 0.93
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang.split('-')[0]!.toLowerCase()))
    if (voice) u.voice = voice
    u.onstart = () => {
      state.current = 'playing'
      setStatus(labels.playing)
      notify(labels.started)
    }
    u.onend = () => {
      state.current = 'stopped'
      setStatus(labels.ended)
    }
    u.onerror = () => {
      state.current = 'stopped'
      notify(labels.error)
    }
    synth.speak(u)
  }

  const stop = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    state.current = 'stopped'
    setStatus(labels.stopped)
  }

  return (
    <>
      <div className="v5-actions">
        <button type="button" className="v5-btn" data-action="v6-audio-edition" data-id={id} onClick={play}>
          {labels.listen}
        </button>
        <button type="button" className="v5-btn" data-action="audio-stop" data-id="" onClick={stop}>
          {labels.stop}
        </button>
      </div>
      <div id="v5-audio-status" role="status">
        {status}
      </div>
    </>
  )
}

/** V26 v6-copy-edition: nashrning doimiy manzili nusxalanadi. */
export function CopyEditionButton({ id, url, labels }: { id: string; url: string; labels: { copy: string; copied: string } }) {
  return (
    <button
      type="button"
      className="v5-btn"
      data-action="v6-copy-edition"
      data-id={id}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url)
          notify(labels.copied)
        } catch {}
      }}
    >
      {labels.copy}
    </button>
  )
}
