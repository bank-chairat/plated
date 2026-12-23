import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getRefreshedProfile } from '@/lib/tokens-server'
import { computeDailyLimit } from '@/lib/tokens'
import ExploreCategoryGrid from '@/components/explore-category-grid'

export default async function ExplorePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const [profile, { data: recipeRows }, { data: savedRows }, { data: unlockedRows }, { data: authorRow }, { data: passedRows }, { data: viewerCoOwnedRows }, { data: clubRows }] = await Promise.all([
    getRefreshedProfile(supabase, user.id),
    // Lightweight — only what's needed to count/filter categories and know
    // which recipes are already saved on the landing grid. Full recipe
    // detail is fetched per-category, on demand, once someone taps in.
    supabase.from('recipes').select('id, tags').neq('user_id', user.id),
    supabase.from('saved_recipes').select('recipe_id').eq('user_id', user.id),
    supabase.from('unlocked_recipes').select('recipe_id').eq('user_id', user.id),
    supabase.from('profiles').select('image').eq('id', user.id).single(),
    // Same recipe_passes table Discover writes to — a recipe swiped left
    // on either screen shouldn't reappear on the other one either.
    supabase.from('recipe_passes').select('recipe_id').eq('user_id', user.id),
    // Same reasoning as discover/page.tsx — .neq('user_id', ...) above
    // only excludes recipes solely owned by this person; an accepted
    // co-owned recipe is also already theirs, not something to discover.
    supabase.from('recipe_co_owners').select('recipe_id').eq('user_id', user.id).eq('status', 'accepted'),
    // Preloaded the same way recipes are, so the clubs side of the swap
    // grid is instant on first swap instead of the client having to
    // fetch it from scratch the first time someone taps the FAB — see
    // explore-category-grid.tsx's initialClubs prop. 6 = MAX_CLUB_TILES
    // (5) + 1, matching the grid's own "5 shown + See all" cutoff.
    supabase
      .from('clubs')
      .select('id, slug, title, description, image, member_count, last_activity_at')
      .order('member_count', { ascending: false })
      .limit(6),
  ])

  // Unread badge / "Joined" stamp — both only meaningful for clubs the
  // viewer has actually joined (a club you've never opened doesn't
  // have a "last seen" to compare against, and treating every never-
  // visited club as permanently unread wouldn't tell you anything
  // useful). Fetched separately since it's a per-viewer join, not
  // something the clubs query above can carry on its own.
  //
  // Filtered to accepted membership specifically — a pending invite
  // row would otherwise incorrectly count as "joined" for both the
  // unread comparison and the new Joined stamp, even though the
  // invite hasn't actually been accepted yet.
  const clubIds = (clubRows ?? []).map((c) => c.id)
  const { data: membershipRows } = clubIds.length
    ? await supabase
      .from('club_members')
      .select('club_id, last_seen_at')
      .eq('user_id', user.id)
      .eq('status', 'accepted')
      .in('club_id', clubIds)
    : { data: [] }
  const lastSeenByClub = new Map((membershipRows ?? []).map((m) => [m.club_id, m.last_seen_at]))

  const clubsWithUnread = (clubRows ?? []).map((c) => ({
    ...c,
    isMember: lastSeenByClub.has(c.id),
    hasUnread: lastSeenByClub.has(c.id) && c.last_activity_at > lastSeenByClub.get(c.id)!,
  }))

  const savedIds = new Set((savedRows ?? []).map((r) => r.recipe_id))
  const passedIds = new Set((passedRows ?? []).map((r) => r.recipe_id))
  const viewerCoOwnedIds = new Set((viewerCoOwnedRows ?? []).map((r) => r.recipe_id))
  const recipes = (recipeRows ?? []).filter(
    (r) => !savedIds.has(r.id) && !passedIds.has(r.id) && !viewerCoOwnedIds.has(r.id),
  )

  const isPremium = Boolean(profile?.is_premium)
  const savesLimit = computeDailyLimit(
    { used: profile?.daily_saves_used ?? 0, resetAt: profile?.saves_reset_at ?? null },
    'save',
    isPremium,
  )
  const unlocksLimit = computeDailyLimit(
    { used: profile?.daily_unlocks_used ?? 0, resetAt: profile?.unlocks_reset_at ?? null },
    'unlock',
    isPremium,
  )

  return (
    <ExploreCategoryGrid
      recipes={recipes}
      userId={user.id}
      isPremium={isPremium}
      unlockedIds={(unlockedRows ?? []).map((r) => r.recipe_id)}
      savesRemaining={savesLimit.remaining}
      savesResetAt={savesLimit.resetAt}
      unlocksRemaining={unlocksLimit.remaining}
      unlocksResetAt={unlocksLimit.resetAt}
      currentUserImage={authorRow?.image ?? null}
      initialClubs={clubsWithUnread}
    />
  )
}
