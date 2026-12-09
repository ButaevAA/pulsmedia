'use client'

import { Icon } from '@/components/Icon'
import { toggleSaved, useSaved } from '@/lib/saved'
import { notify } from '@/lib/toast'

type Labels = { save: string; saved: string; saveLabel: string; unsaveLabel: string; savedToast: string; unsavedToast: string }

/** V26 saveButton(a, small): katta variantda matn ham bor. */
export function SaveButton({ id, labels, small = false }: { id: string; labels: Labels; small?: boolean }) {
  const saved = useSaved().includes(id)
  return (
    <button
      type="button"
      className="v5-iconbutton"
      data-action="save"
      data-id={id}
      aria-pressed={saved}
      aria-label={saved ? labels.unsaveLabel : labels.saveLabel}
      onClick={() => notify(toggleSaved(id) ? labels.savedToast : labels.unsavedToast)}
    >
      <Icon name={saved ? 'bookmark-check' : 'bookmark'} />
      {small ? null : <span>{saved ? labels.saved : labels.save}</span>}
    </button>
  )
}
