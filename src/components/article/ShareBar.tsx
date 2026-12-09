'use client'

import { Icon } from '@/components/Icon'
import { notify } from '@/lib/toast'

type Labels = {
  share: string
  shareLabel: string
  copy: string
  copyLabel: string
  copiedToast: string
  instagramLabel: string
  instagramToast: string
  telegramLabel: string
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** V26 .v5-sharebar: matnli tugmalar + p17 ikonka qatori (mobil). */
export function ShareBar({ id, url, title, labels }: { id: string; url: string; title: string; labels: Labels }) {
  const tg = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`
  const li = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`
  const onCopy = async () => {
    if (await copy(url)) notify(labels.copiedToast)
  }
  // Instagram havola orqali ulashishni qo‘llamaydi: sarlavha va havola nusxalanadi.
  const onInstagram = async () => {
    if (await copy(`${title}\n\n${url}\n\n@pulsnotes`)) notify(labels.instagramToast)
  }
  return (
    <div className="v5-sharebar" aria-label={labels.shareLabel}>
      <span>{labels.share}</span>
      <button type="button" data-action="instagram" data-id={id} onClick={onInstagram}>
        <Icon name="instagram" />
        Instagram
      </button>
      <a href={tg} target="_blank" rel="noopener noreferrer" data-share="telegram" data-id={id}>
        <Icon name="send" />
        Telegram
      </a>
      <a href={li} target="_blank" rel="noopener noreferrer" data-share="linkedin" data-id={id}>
        <Icon name="linkedin" />
        LinkedIn
      </a>
      <button type="button" data-action="copy" data-id={id} onClick={onCopy}>
        <Icon name="link" />
        {labels.copy}
      </button>
      <span className="p17-social-row" role="group" aria-label={labels.shareLabel}>
        <button type="button" className="p17-share-icon p17-share-instagram" data-action="instagram" data-id={id} aria-label={labels.instagramLabel} title={labels.instagramLabel} onClick={onInstagram}>
          <Icon name="instagram" />
        </button>
        <a className="p17-share-icon p17-share-telegram" href={tg} target="_blank" rel="noopener noreferrer" data-share="telegram" data-id={id} aria-label={labels.telegramLabel} title={labels.telegramLabel}>
          <Icon name="send" />
        </a>
        <a className="p17-share-icon p17-share-linkedin" href={li} target="_blank" rel="noopener noreferrer" data-share="linkedin" data-id={id} aria-label="LinkedIn" title="LinkedIn">
          <Icon name="linkedin" />
        </a>
        <button type="button" className="p17-share-icon p17-share-copy" data-action="copy" data-id={id} aria-label={labels.copyLabel} title={labels.copyLabel} onClick={onCopy}>
          <Icon name="link" />
        </button>
      </span>
    </div>
  )
}
