'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { knownUtmSource } from '@/lib/analytics/referrer'
import type { Locale } from '@/lib/i18n'

/**
 * Birinchi tomon agregat hisoblagichlari (PLAN.md 12.3 PR 12). DOM chiqarmaydi (null).
 * Cookie, qurilma ID, IP yoki to‘liq URL yuborilmaydi: faqat yo‘l, referrer XOSTI (tabning birinchi
 * sahifasida), ma’lum utm_source, CTA joylashuvi, ulashish tarmog‘i va maqola ID. Maqola sahifasida “oxirigacha
 * o‘qildi” — maqola oxiri (.p18-story-footer) ekranda ko‘ringanda bir marta. GPC yoki DNT yoqilgan bo‘lsa — hech narsa.
 */

const ENDPOINT = '/api/collect/'
const CTA_SELECTOR = '[data-p7-placement], [data-p25-placement], [data-p7-cta]'
const REC_SELECTOR = '.p18-next'
const SHARE_SELECTOR = '[data-article-id] [data-share], [data-article-id] [data-action="copy"], [data-article-id] [data-action="instagram"]'
const READ_END_SELECTOR = '[data-article-id] .p18-story-footer'
const SHARE_NETWORKS = new Set(['telegram', 'linkedin', 'copy', 'instagram'])

let firstSent = false

function allowed(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string }
  const w = window as Window & { doNotTrack?: string }
  return !(nav.globalPrivacyControl === true || nav.doNotTrack === '1' || w.doNotTrack === '1' || nav.msDoNotTrack === '1')
}

function send(body: Record<string, string>) {
  try {
    const data = JSON.stringify(body)
    if (typeof navigator.sendBeacon === 'function' && navigator.sendBeacon(ENDPOINT, new Blob([data], { type: 'text/plain' }))) return
    void fetch(ENDPOINT, { method: 'POST', body: data, keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain' } }).catch(() => undefined)
  } catch {
    // hisoblagich sahifani hech qachon buzmaydi
  }
}

function placementOf(el: Element): string {
  const d = (el as HTMLElement).dataset ?? {}
  return (d.p7Placement || d.p25Placement || d.p7Cta || '').slice(0, 40)
}

function articleId(): string | undefined {
  const v = document.querySelector('[data-article-id]')?.getAttribute('data-article-id') ?? ''
  return /^\d{1,12}$/.test(v) ? v : undefined
}

function referrerHost(): string {
  try {
    return document.referrer ? new URL(document.referrer).host : ''
  } catch {
    return ''
  }
}

export function Analytics({ locale }: { locale: Locale }) {
  const pathname = usePathname()

  // Sahifa ko‘rish + shu sahifadagi CTA’lar ko‘rinishi.
  useEffect(() => {
    if (!allowed() || !pathname) return
    let observer: IntersectionObserver | null = null
    let readObserver: IntersectionObserver | null = null
    const seen = new WeakSet<Element>()
    const timers: ReturnType<typeof setTimeout>[] = []

    const scan = () => {
      if (!observer) return
      for (const el of document.querySelectorAll(CTA_SELECTOR)) {
        // Ichma-ich CTA (bo‘lim + uning tugmasi) bitta element sifatida sanaladi: eng tashqisi.
        if (seen.has(el) || el.parentElement?.closest(CTA_SELECTOR) || !placementOf(el)) continue
        seen.add(el)
        observer.observe(el)
      }
    }

    timers.push(
      setTimeout(() => {
        const body: Record<string, string> = { e: 'pv', l: locale, p: pathname }
        const a = articleId()
        if (a) body.a = a
        if (!firstSent) {
          firstSent = true
          body.r = referrerHost()
          const u = knownUtmSource(new URLSearchParams(window.location.search).get('utm_source'))
          if (u) body.u = u
        }
        send(body)
        if ('IntersectionObserver' in window) {
          observer = new IntersectionObserver(
            (entries) => {
              for (const en of entries) {
                if (!en.isIntersecting) continue
                observer?.unobserve(en.target)
                const ev: Record<string, string> = { e: 'cta_view', l: locale, p: pathname, k: placementOf(en.target) }
                const id = articleId()
                if (id) ev.a = id
                send(ev)
              }
            },
            { threshold: 0.5 },
          )
          scan()
          timers.push(setTimeout(scan, 1500))
          // Maqola oxiri ekranda ko‘rindi → bir marta “oxirigacha o‘qildi”.
          const end = a ? document.querySelector(READ_END_SELECTOR) : null
          if (end && a) {
            readObserver = new IntersectionObserver((entries) => {
              if (!entries.some((en) => en.isIntersecting)) return
              readObserver?.disconnect()
              readObserver = null
              send({ e: 'read', l: locale, p: pathname, a })
            })
            readObserver.observe(end)
          }
        }
      }, 0),
    )
    return () => {
      timers.forEach(clearTimeout)
      observer?.disconnect()
      observer = null
      readObserver?.disconnect()
      readObserver = null
    }
  }, [pathname, locale])

  // CTA va tavsiya havolalari bosilishi.
  useEffect(() => {
    if (!allowed()) return
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null
      const p = window.location.pathname
      const share = target?.closest?.(SHARE_SELECTOR) as HTMLElement | null | undefined
      if (share) {
        const k = share.dataset.share || share.dataset.action || ''
        const a = articleId()
        if (a && SHARE_NETWORKS.has(k)) send({ e: 'share', l: locale, p, k, a })
        return
      }
      const link = target?.closest?.('a')
      if (!link) return
      const cta = link.closest(CTA_SELECTOR)
      if (cta) {
        const k = placementOf(link.matches(CTA_SELECTOR) ? link : cta)
        if (k) {
          const ev: Record<string, string> = { e: 'cta_click', l: locale, p, k }
          const a = articleId()
          if (a) ev.a = a
          send(ev)
        }
        return
      }
      if (link.closest(REC_SELECTOR)) {
        const a = articleId()
        if (a) send({ e: 'rec_click', l: locale, p, a })
      }
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [locale])

  return null
}
