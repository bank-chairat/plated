'use client'

import { useState } from 'react'
import UserProfileSheet from '@/components/user-profile-sheet'

type Props = {
  authorId: string
  viewerId: string
  className?: string
  ariaLabel?: string
  children: React.ReactNode
  /** Prevents taps from also triggering a parent drag gesture — needed
   * inside the swipe deck's draggable card, not on the plain recipe page. */
  stopPropagation?: boolean
}

/** Wraps any trigger content (an avatar row, an icon button, etc.) so
 * tapping it opens the author's profile as a bottom sheet instead of
 * navigating to a full page. */
export default function ProfileTriggerButton({ authorId, viewerId, className, ariaLabel, children, stopPropagation = false }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onPointerDown={stopPropagation ? (e) => e.stopPropagation() : undefined}
        onClick={(e) => {
          if (stopPropagation) e.stopPropagation()
          setOpen(true)
        }}
        aria-label={ariaLabel}
        className={className}
      >
        {children}
      </button>
      <UserProfileSheet userId={open ? authorId : null} viewerId={viewerId} onClose={() => setOpen(false)} />
    </>
  )
}
