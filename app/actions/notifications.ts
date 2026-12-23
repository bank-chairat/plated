'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export type NotificationPreferences = {
  ratings: boolean
  comments: boolean
  recipeUpdates: boolean
  productUpdates: boolean
}

const DEFAULT_PREFERENCES: NotificationPreferences = {
  ratings: true,
  comments: true,
  recipeUpdates: true,
  productUpdates: false,
}

// Fetch the current user's saved notification preferences. Returns the
// defaults (not an error) if the user has never saved a preference before —
// the row is only created on first write, not on signup.
export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data, error } = await supabase
    .from('notification_preferences')
    .select('ratings, comments, recipe_updates, product_updates')
    .eq('user_id', user.id)
    .maybeSingle()

  if (error) {
    console.error('Failed to load notification preferences:', error)
    return DEFAULT_PREFERENCES
  }

  if (!data) return DEFAULT_PREFERENCES

  return {
    ratings: data.ratings,
    comments: data.comments,
    recipeUpdates: data.recipe_updates,
    productUpdates: data.product_updates,
  }
}

// Upserts the full preferences row — called with the complete object each
// time (not a partial patch), since the UI always has the full state in
// memory and this keeps the row shape simple to reason about.
export async function updateNotificationPreferences(
  preferences: NotificationPreferences,
): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { error } = await supabase.from('notification_preferences').upsert({
    user_id: user.id,
    ratings: preferences.ratings,
    comments: preferences.comments,
    recipe_updates: preferences.recipeUpdates,
    product_updates: preferences.productUpdates,
  })

  if (error) {
    console.error('Failed to save notification preferences:', error)
    throw new Error('Could not save your notification settings — please try again.')
  }
}
