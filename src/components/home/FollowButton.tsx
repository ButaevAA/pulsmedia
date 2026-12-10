'use client'

import { Icon } from '@/components/Icon'
import { toggleFollow, useFollows } from '@/lib/follows'
import { notify } from '@/lib/toast'

export type FollowLabels = { follow: string; following: string; followToast: string; unfollowToast: string }

/** V26 follow(type, id). */
export function FollowButton({ type, id, labels }: { type: 'topic' | 'organization' | 'author'; id: string; labels: FollowLabels }) {
  const key = `${type}:${id}`
  const on = useFollows().includes(key)
  return (
    <button
      type="button"
      className={on ? 'v5-btn' : 'v5-btn v5-btn-primary'}
      data-action="v6-follow"
      data-type={type}
      data-id={id}
      aria-pressed={on}
      onClick={() => notify(toggleFollow(key) ? labels.followToast : labels.unfollowToast)}
    >
      <Icon name={on ? 'check' : 'plus'} />
      {on ? labels.following : labels.follow}
    </button>
  )
}
