'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { BackButton, FACTS, useTitleBar } from '@/components/recipe-parts'
import { createClient } from '@/lib/supabase/client'
import { computeMatchPercent } from '@/lib/match'
import BottomSheet from '@/components/bottom-sheet'
import RecipeSheetContent from '@/components/recipe-sheet-content'
import ProfileRecipeList from '@/components/profile-recipe-list'
import ProfileActivityFeed from '@/components/profile-activity-feed'

type ProfileData = {
  id: string
  name: string | null
  handle: string | null
  bio: string | null
  image: string | null
  level: string
  is_premium?: boolean
}

type RecipeCard = {
  id: string
  title: string
  image: string
  plate_image?: string | null
  ingredients: { name: string }[]
  time_minutes: number
  difficulty: string
  match_percent: number
  /** True when this recipe is someone else's and the viewer hasn't
   * unlocked it — same rule recipe-sheet-content.tsx uses
   * (isOwner || row exists in unlocked_recipes). Always false when
   * viewing your own profile, since every recipe there is your own. */
  locked: boolean
}

type Props = {
  userId: string | null
  viewerId: string
  onClose: () => void
}

const INITIAL_RECIPE_COUNT = 6

/** Read-only profile preview shown as a page over the current one instead of a full
 * page navigation — sidesteps the whole "back button" problem entirely,
 * since closing it is just local state, not browser history. */
export default function UserProfileSheet({ userId, viewerId, onClose }: Props) {
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [recipes, setRecipes] = useState<RecipeCard[]>([])
  const [totalSaves, setTotalSaves] = useState(0)
  const [loading, setLoading] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null)
  const [profileTab, setProfileTab] = useState<'recipes' | 'activity'>('recipes')

  useEffect(() => {
    if (!userId) {
      setShowAll(false)
      setSelectedRecipeId(null)
      setProfileTab('recipes')
      return
    }
    let cancelled = false
    setLoading(true)

    async function load() {
      const supabase = createClient()

      // A profile's recipe grid needs rows it owns outright, plus rows
      // it was invited into and has *accepted* — same accepted-only
      // rule used everywhere else joint ownership shows up. Since
      // co-ownership now lives in a separate join table (a recipe can
      // have several co-owners), that second set is resolved as its
      // own query first, same pattern as lib/activity-feed.ts.
      const { data: acceptedCoOwnedRecipeIds } = await supabase
        .from('recipe_co_owners')
        .select('recipe_id')
        .eq('user_id', userId)
        .eq('status', 'accepted')

      const coOwnedRecipeIds = (acceptedCoOwnedRecipeIds ?? []).map((r) => r.recipe_id)

      const [{ data: profileRow }, { data: recipeRows }, { data: viewerPantry }] = await Promise.all([
        supabase.from('profiles').select('id, name, handle, bio, image, level, is_premium').eq('id', userId).single(),
        supabase
          .from('recipes')
          .select('*')
          .or(
            coOwnedRecipeIds.length > 0
              ? `user_id.eq.${userId},id.in.(${coOwnedRecipeIds.join(',')})`
              : `user_id.eq.${userId}`,
          )
          .order('grid_order', { ascending: true, nullsFirst: false })
          .order('created_at', { ascending: false }),
        supabase.from('pantry_items').select('name').eq('user_id', viewerId),
      ])

      if (cancelled) return

      const withMatch = (recipeRows ?? []).map((r) => ({
        ...r,
        match_percent: computeMatchPercent(r.ingredients ?? [], viewerPantry ?? []),
      }))

      const recipeIds = withMatch.map((r) => r.id)
      const isOwnProfile = userId === viewerId

      const [{ count }, { data: unlockedRows }, { data: viewerCoOwnedRows }] = await Promise.all([
        recipeIds.length
          ? supabase.from('saved_recipes').select('id', { count: 'exact', head: true }).in('recipe_id', recipeIds)
          : Promise.resolve({ count: 0 }),
        // Only relevant for someone else's profile — you never need to
        // unlock your own recipes, so skip the query entirely there.
        !isOwnProfile && recipeIds.length
          ? supabase.from('unlocked_recipes').select('recipe_id').eq('user_id', viewerId).in('recipe_id', recipeIds)
          : Promise.resolve({ data: [] as { recipe_id: string }[] }),
        // Same "viewer never needs to unlock a recipe they co-own" rule
        // as before, just resolved against the join table now that a
        // recipe can have several co-owners.
        !isOwnProfile && recipeIds.length
          ? supabase
            .from('recipe_co_owners')
            .select('recipe_id')
            .eq('user_id', viewerId)
            .eq('status', 'accepted')
            .in('recipe_id', recipeIds)
          : Promise.resolve({ data: [] as { recipe_id: string }[] }),
      ])

      if (cancelled) return

      const unlockedIds = new Set((unlockedRows ?? []).map((r) => r.recipe_id))
      const viewerCoOwnedIds = new Set((viewerCoOwnedRows ?? []).map((r) => r.recipe_id))
      const withLocked = withMatch.map((r) => ({
        ...r,
        locked: !isOwnProfile && !viewerCoOwnedIds.has(r.id) && !unlockedIds.has(r.id),
      }))

      setProfile(profileRow ?? null)
      setRecipes(withLocked)
      setTotalSaves(count ?? 0)
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [userId, viewerId])

  const nameRef = useRef<HTMLHeadingElement>(null)
  const bar = useTitleBar(nameRef, !loading && Boolean(profile))

  const displayName = profile?.name ?? 'Unknown'
  const handle = profile?.handle ?? `@${displayName.toLowerCase().replace(/\s+/g, '')}`
  const visibleRecipes = showAll ? recipes : recipes.slice(0, INITIAL_RECIPE_COUNT)
  const hasMore = recipes.length > INITIAL_RECIPE_COUNT && !showAll

  return (
    <BottomSheet
      open={Boolean(userId)}
      onClose={onClose}
      page
      contentClassName="px-6 pb-[max(2rem,env(safe-area-inset-bottom))]"
    >
      {loading || !profile ? (
        <>
          <div className="-ml-3 pt-[max(0.75rem,env(safe-area-inset-top))]"><BackButton onClick={onClose} /></div>
          <div className="mt-6 flex items-center gap-5 animate-pulse">
            <div className="size-20 shrink-0 rounded-full bg-secondary" />
            <div className="flex flex-1 flex-col gap-2.5">
              <div className="h-7 w-32 rounded-full bg-secondary" />
              <div className="h-4 w-24 rounded-full bg-secondary" />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="pointer-events-none sticky top-0 z-30 h-0">
            <div
              ref={bar.barRef}
              aria-hidden
              style={{ opacity: bar.solid }}
              className={`absolute -inset-x-6 top-0 bg-background pb-2 pl-[4.25rem] pr-6 pt-[max(0.75rem,env(safe-area-inset-top))] ${bar.solid > 0.5 ? 'pointer-events-auto' : ''}`}
            >
              <span className={`block truncate font-serif text-xl font-light leading-[2.75rem] text-foreground transition-opacity duration-200 ${bar.past ? 'opacity-100' : 'opacity-0'}`}>{displayName}</span>
            </div>
            <div className="absolute -left-3 top-[max(0.75rem,env(safe-area-inset-top))]"><BackButton onClick={onClose} /></div>
          </div>

          {/* The cook, half off the corner like a plate */}
          <div className="absolute right-[-11.7cqw] top-[calc(env(safe-area-inset-top)*0.35-11.7cqw)] flex size-[56.5cqw] max-w-80 max-h-80 items-center justify-center overflow-hidden rounded-full bg-secondary">
            {profile.image ? (
              <Image src={profile.image} alt="" fill className="object-cover" />
            ) : (
              <span className="select-none font-serif text-6xl font-light text-foreground">{displayName[0]?.toUpperCase()}</span>
            )}
          </div>

          <div className="relative flex flex-col pt-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)]">
            <h1 ref={nameRef} className="max-w-[calc(100%-38cqw)] font-serif text-[2.5rem] font-light leading-[1.04] tracking-tight text-foreground [overflow-wrap:anywhere]">{displayName}</h1>
            <p className={`mt-2 ${FACTS}`}>{profile.level}, {handle.startsWith('@') ? handle : `@${handle}`}</p>
            {profile.bio && <p className="mt-6 text-[15px] leading-relaxed text-foreground">{profile.bio}</p>}
            <p className={`mt-0.5 ${FACTS}`}>
              {recipes.length} {recipes.length === 1 ? 'recipe' : 'recipes'}
              {totalSaves > 0 && `, saved ${totalSaves} ${totalSaves === 1 ? 'time' : 'times'}`}
            </p>

            <div className="mt-6 mb-5 flex gap-6" role="tablist">
              {(['recipes', 'activity'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={profileTab === tab}
                  onClick={() => setProfileTab(tab)}
                  className={`h-11 border-b outline-none font-serif text-xl font-light capitalize transition-colors ${profileTab === tab ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground'}`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {profileTab === 'activity' ? (
              <div className="-mx-6">
                <ProfileActivityFeed
                  profileUserId={profile.id}
                  isOwn={profile.id === viewerId}
                  onOpenRecipe={setSelectedRecipeId}
                />
              </div>
            ) : recipes.length > 0 ? (
              <ProfileRecipeList
                recipes={visibleRecipes}
                facts={(recipe) => `${recipe.time_minutes} min, ${Math.round((recipe.match_percent / 100) * recipe.ingredients.length)} of ${recipe.ingredients.length} at home`}
                onOpen={setSelectedRecipeId}
              />
            ) : null}

          {profileTab === 'recipes' && hasMore && (
            <button
              onClick={() => setShowAll(true)}
              className="h-11 text-center text-sm text-muted-foreground"
            >
              Show more
            </button>
          )}
        </div>
        </>
      )}

      {/* Its own page on top, so going back finds the profile where you left it. */}
      <BottomSheet open={Boolean(selectedRecipeId)} onClose={() => setSelectedRecipeId(null)} page>
        {selectedRecipeId && (
          <RecipeSheetContent recipeId={selectedRecipeId} viewerId={viewerId} onBack={() => setSelectedRecipeId(null)} />
        )}
      </BottomSheet>
    </BottomSheet>
  )
}
