import type { SupabaseClient } from '@supabase/supabase-js'
import { computeDailyLimit, type DailyLimitState } from './tokens'

/**
 * Fetches a profile and, if the user owns it (or is otherwise allowed to
 * update it under RLS), persists any passive daily-cycle expiry for both
 * Save and Unlock since their last visit — mirrors the old token-refill
 * check, just against two independent 24h cycles instead of one 4h
 * trickle. If the update is not permitted (e.g. fetching someone else's
 * profile as a different signed-in user), this just returns the stored
 * values without attempting to write.
 *
 * This only ever resets an *expired* cycle to a clean slate for display
 * purposes — it never increments usage. Actual consumption happens
 * through the save_recipe/unlock_recipe RPCs (016-daily-limits.sql),
 * which are the real enforcement point.
 */
export async function getRefreshedProfile(supabase: SupabaseClient, userId: string) {
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single()

  if (!profile) return null

  const isPremium = profile.is_premium ?? false

  const saveState: DailyLimitState = {
    used: profile.daily_saves_used ?? 0,
    resetAt: profile.saves_reset_at ?? null,
  }
  const unlockState: DailyLimitState = {
    used: profile.daily_unlocks_used ?? 0,
    resetAt: profile.unlocks_reset_at ?? null,
  }

  const saveRefreshed = computeDailyLimit(saveState, 'save', isPremium)
  const unlockRefreshed = computeDailyLimit(unlockState, 'unlock', isPremium)

  if (!saveRefreshed.changed && !unlockRefreshed.changed) return profile

  const { data: updated } = await supabase
    .from('profiles')
    .update({
      daily_saves_used: saveRefreshed.used,
      saves_reset_at: saveRefreshed.resetAt,
      daily_unlocks_used: unlockRefreshed.used,
      unlocks_reset_at: unlockRefreshed.resetAt,
    })
    .eq('id', userId)
    .select('*')
    .single()

  return (
    updated ?? {
      ...profile,
      daily_saves_used: saveRefreshed.used,
      saves_reset_at: saveRefreshed.resetAt,
      daily_unlocks_used: unlockRefreshed.used,
      unlocks_reset_at: unlockRefreshed.resetAt,
    }
  )
}
