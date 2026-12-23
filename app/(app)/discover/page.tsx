import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { computeMatchPercent, getIngredientOwnership } from '@/lib/match'
import { getRefreshedProfile } from '@/lib/tokens-server'
import { computeDailyLimit } from '@/lib/tokens'
import RecipeSwipeDeck from '@/components/recipe-swipe-deck'

export default async function DiscoverPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const [profile, { data: rawRecipes }, { data: savedRows }, { data: authors }, { data: pantryItems }, { data: unlockedRows }, { data: allReviewRows }, { data: groceryRows }, { data: passedRows }, { data: viewerCoOwnedRows }] = await Promise.all([
    getRefreshedProfile(supabase, user.id),
    supabase.from('recipes').select('*').neq('user_id', user.id).order('created_at', { ascending: false }),
    supabase.from('saved_recipes').select('recipe_id').eq('user_id', user.id),
    supabase.from('profiles').select('id, name, handle, level, image'),
    supabase.from('pantry_items').select('name').eq('user_id', user.id),
    supabase.from('unlocked_recipes').select('recipe_id').eq('user_id', user.id),
    // Fetched unfiltered here (rather than scoped to this page's feed
    // recipe ids, which would require waiting for `recipes` above to
    // resolve first) specifically so this can run in the same parallel
    // batch instead of as a separate sequential round-trip afterward.
    // Slightly more data than strictly needed, but removing a whole
    // extra network hop is worth more than the saved bytes here.
    supabase.from('reviews').select('*'),
    supabase.from('grocery_list').select('name').eq('user_id', user.id),
    supabase.from('recipe_passes').select('recipe_id').eq('user_id', user.id),
    // .neq('user_id', ...) above only excludes recipes this person solely
    // owns — a recipe they've accepted co-ownership of also isn't
    // something to "discover," it's already theirs, so this query
    // resolves that second set for the JS filter below.
    supabase.from('recipe_co_owners').select('recipe_id').eq('user_id', user.id).eq('status', 'accepted'),
  ])

  const viewerCoOwnedIds = new Set((viewerCoOwnedRows ?? []).map((r) => r.recipe_id))
  const recipes = (rawRecipes ?? []).filter((r) => !viewerCoOwnedIds.has(r.id))

  const savedIds = new Set((savedRows ?? []).map((r) => r.recipe_id))
  const passedIds = new Set((passedRows ?? []).map((r) => r.recipe_id))
  const unlockedIds = (unlockedRows ?? []).map((r) => r.recipe_id)
  const authorMap = Object.fromEntries((authors ?? []).map((a) => [a.id, a]))

  const reviewsByRecipe = new Map<string, any[]>()
  for (const row of (allReviewRows ?? []) as any[]) {
    const list = reviewsByRecipe.get(row.recipe_id) ?? []
    list.push(row)
    reviewsByRecipe.set(row.recipe_id, list)
  }

  const enriched = (recipes ?? [])
    .filter((r) => !savedIds.has(r.id) && !passedIds.has(r.id))
    .map((r) => {
      const allRows = (reviewsByRecipe.get(r.id) ?? []).map((row) => ({
        ...row,
        reviewerName: row.user_id === user.id ? 'You' : (authorMap[row.user_id]?.name ?? 'Unknown'),
        reviewerImage: authorMap[row.user_id]?.image ?? null,
      }))
      const recipeReviews = allRows.filter((row) => !row.is_author_note)
      const authorNote = allRows.find((row) => row.is_author_note) ?? null
      return {
        ...r,
        match_percent: computeMatchPercent(r.ingredients ?? [], pantryItems ?? []),
        ownership: getIngredientOwnership(r.ingredients ?? [], pantryItems ?? []),
        author: authorMap[r.user_id] ?? { id: r.user_id, name: 'Unknown', handle: null, level: '', image: null },
        reviews: recipeReviews,
        myReview: recipeReviews.find((row) => row.user_id === user.id && row.rating != null) ?? null,
        authorNote,
      }
    })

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
  const currentUserImage = authorMap[user.id]?.image ?? null

  return (
    <div className="fixed inset-0 z-0 bg-background flex justify-center">
      <div className="w-full max-w-lg h-full">
        <RecipeSwipeDeck
          recipes={enriched}
          userId={user.id}
          isPremium={isPremium}
          unlockedIds={unlockedIds}
          savesRemaining={savesLimit.remaining}
          savesResetAt={savesLimit.resetAt}
          unlocksRemaining={unlocksLimit.remaining}
          unlocksResetAt={unlocksLimit.resetAt}
          existingGroceryNames={(groceryRows ?? []).map((g) => g.name)}
          currentUserImage={currentUserImage}
          emptyTitle="Clean plate"
          emptyDescription="You’ve seen everything for now."
        />
      </div>
    </div>
  )
}
