'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

type Props = {
  userId: string
  hasUnread: boolean
}

/**
 * Marks all of this user's notifications as read. Deliberately implemented
 * as a client-side effect rather than a server-component side effect —
 * Next.js prefetches links in the viewport (e.g. the bottom nav's Profile
 * tab), which would silently execute a server component's body, including
 * any mutation inside it, before the user ever actually opens the page.
 * A useEffect only runs after real navigation + hydration, so this only
 * fires when someone genuinely visits their profile.
 *
 * cook_collab_invite and recipe_collab_invite notifications are
 * deliberately excluded — their `read` flag doubles as "has this
 * invite been responded to" (see renderInviteRow in profile-view.tsx).
 * If this effect marked them read on page load, the Accept/Decline
 * buttons would disappear before the user ever got a chance to click
 * them, and respondToCookInvite/respondToRecipeInvite (the only things
 * that are supposed to flip that flag) would never run. Invite
 * notifications only get marked read inside those response functions,
 * once the user has actually accepted or declined.
 */
export default function MarkNotificationsRead({ userId, hasUnread }: Props) {
  useEffect(() => {
    if (!hasUnread) return
    const supabase = createClient()
    supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', userId)
      .eq('read', false)
      .not('type', 'in', '(cook_collab_invite,recipe_collab_invite)')
      .then(({ error }) => {
        if (error) {
          console.error('Failed to mark notifications as read:', error)
        }
      })
  }, [userId, hasUnread])

  return null
}
