'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import Image from 'next/image'
import { ArrowLeft, Zap, Heart, CalendarDays, Soup, Leaf, Recycle, RefreshCw, Plus, Users, Search } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { computeMatchPercent, getIngredientOwnership } from '@/lib/match'
import { SHOW_CLUBS } from '@/lib/features'
import ExplorePicker from '@/components/explore-picker'
import RecipeSwipeDeck from '@/components/recipe-swipe-deck'
import CreateClubSheet from '@/components/create-club-sheet'
import BottomSheet from '@/components/bottom-sheet'
import BobbingDots from '@/components/recipe-form/bobbing-dots'
import { useAppToast } from '@/components/app-toast'
import { inviteClubMember } from '@/lib/club-collab'
import type { SearchedProfile } from '@/lib/collab'
import { getImageBrightness } from '@/lib/image-brightness'

const categories = [
  { tag: 'weeknight', title: 'Quick weeknight', subtitle: 'On the table in 30', icon: Zap, photo: '/plate-pasta.webp' },
  { tag: 'date-night', title: 'Date night', subtitle: 'Worth the extra effort', icon: Heart, photo: '/plate-spaghetti.webp' },
  { tag: 'meal-prep', title: 'Meal prep Sunday', subtitle: 'Cook once, eat all week', icon: CalendarDays, photo: '/plate-ricebowl.webp' },
  { tag: 'comfort-food', title: 'Comfort food', subtitle: 'Cozy and familiar', icon: Soup, photo: '/plate-ramen.webp' },
  { tag: 'vegetarian', title: 'Vegetarian', subtitle: 'No meat, no compromise', icon: Leaf, photo: '/plate-stirfry.webp' },
  { tag: 'use-up-produce', title: 'Use up your fridge', subtitle: 'Rescue what you have', icon: Recycle, photo: '/plate-shakshuka.webp' },
]

// Cycles through the app's existing palette instead of introducing new
// colors — three tints repeated across six cards.
const TINTS = [
  { bg: 'bg-primary', title: 'text-primary-foreground', subtitle: 'text-primary-foreground/70', icon: 'text-primary-foreground/25' },
  { bg: 'bg-accent', title: 'text-accent-foreground', subtitle: 'text-accent-foreground/70', icon: 'text-accent-foreground/25' },
  { bg: 'bg-secondary', title: 'text-secondary-foreground', subtitle: 'text-secondary-foreground/70', icon: 'text-secondary-foreground/25' },
]

// Five actual clubs are shown at a time. One extra club is kept
// buffered so we know whether the "Load more" tile is needed.
const CLUBS_PER_LOAD = 5

type Club = {
  id: string
  slug: string
  title: string
  description: string
  image: string | null
  member_count: number
  // Same known gap as hasUnread below — only computed for the
  // server-rendered initial set, not clubs loaded via "load more".
  isMember?: boolean
  // Only ever true for clubs the viewer has joined — computed
  // server-side in explore/page.tsx by comparing the club's
  // last_activity_at against the viewer's own club_members.last_seen_at.
  // Clubs loaded via client-side "load more" pagination (see
  // CLUBS_PER_LOAD below) don't get this computed, so the badge is only
  // reliable on the initial server-rendered set — a known gap, not
  // something silently working everywhere.
  hasUnread?: boolean
}

// Same three-tint cycle as TINTS below, applied deterministically by
// title so a given club always lands on the same placeholder color
// instead of a random one that'd shift on every render — mirrors the
// logic in create-club-sheet.tsx so a club's color is consistent
// between the creation sheet and the grid tile.
function tintForTitle(title: string) {
  const sum = [...title].reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  return TINTS[sum % TINTS.length]
}

// Lightweight shape used for the category tiles/counts on the landing
// screen — full recipe detail is fetched per-category, on demand.
type LightRecipe = { id: string; tags: string[] }

type FullRecipe = {
  id: string
  title: string
  image: string
  time_minutes: number
  difficulty: string
  appliances: string[]
  tags: string[]
  ingredients: { name: string; amount?: string; quantity?: number; unit?: string }[]
  ownership: boolean[]
  steps: string[]
  images: string[]
  pairings: {
    type: 'Side' | 'Drink' | 'Music'
    label: string
    matchedRecipe?: { id: string; title: string; image: string } | null
    artist?: string
    artworkUrl?: string
    previewUrl?: string
    storeUrl?: string
  }[]
  match_percent: number
  isOwner: boolean
  reviews: any[]
  myReview: any
  authorNote: any
  servings?: number
  calories_per_serving?: number | null
  protein_g_per_serving?: number | null
  carbs_g_per_serving?: number | null
  fat_g_per_serving?: number | null
  nutrition_incomplete?: boolean
  author: { id: string; name: string; level: string; image: string | null }
}

type Props = {
  recipes: LightRecipe[]
  userId: string
  isPremium: boolean
  unlockedIds: string[]
  savesRemaining: number
  savesResetAt: string | null
  unlocksRemaining: number
  unlocksResetAt: string | null
  currentUserImage: string | null
  // Preloaded server-side by explore/page.tsx the same way `recipes`
  // is, so the clubs side of the swap grid renders instantly on first
  // swap instead of the client fetching from scratch at that moment.
  initialClubs: Club[]
}

export default function ExploreCategoryGrid({
  recipes,
  userId,
  isPremium,
  unlockedIds,
  savesRemaining,
  savesResetAt,
  unlocksRemaining,
  unlocksResetAt,
  currentUserImage,
  initialClubs,
}: Props) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [chosenTag, setChosenTag] = useState(categories[0].tag)
  const [fullRecipes, setFullRecipes] = useState<FullRecipe[]>([])
  const [loadCategoryError, setLoadCategoryError] = useState<string | null>(null)

  // Distinguishes "still fetching" from "genuinely empty" — without
  // this, fullRecipes starting as [] made RecipeSwipeDeck's real empty
  // state ("You're all caught up") flash on screen the instant a
  // category was tapped, before the fetch had even resolved.
  const [loadingCategory, setLoadingCategory] = useState(false)
  const [existingGroceryNames, setExistingGroceryNames] = useState<string[]>([])

  // Whether the grid is currently showing clubs instead of recipe
  // categories — toggled by the swap FAB, independent of activeTag
  // (which is category-swipe-deck state and doesn't apply to clubs).
  // Reads ?view=clubs so navigating back from a club page (see
  // club-view.tsx's back button, which pushes exactly that URL) lands
  // on the clubs side of the swap instead of always resetting to
  // categories — showingClubs is otherwise pure local state with no
  // memory of which side you were on before leaving this page.
  const [showingClubs, setShowingClubs] = useState(searchParams.get('view') === 'clubs')
  const [clubs, setClubs] = useState<Club[]>(initialClubs)
  const [visibleClubCount, setVisibleClubCount] = useState(
    Math.min(CLUBS_PER_LOAD, initialClubs.length),
  )
  const [hasMoreClubs, setHasMoreClubs] = useState(initialClubs.length > CLUBS_PER_LOAD)
  const [loadingMoreClubs, setLoadingMoreClubs] = useState(false)

  // Deliberately separate from `clubs` above — that's just the top-6-
  // by-popularity subset shown in the grid, which may not include
  // every club the viewer is actually a member of (and may include
  // ones they aren't). The swap FAB's dot needs to answer "is there
  // new activity in *any* club I've joined," so it gets its own
  // dedicated query covering the viewer's full membership list rather
  // than reusing the limited preview set.
  const [hasAnyClubUnread, setHasAnyClubUnread] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('club_members')
      .select('last_seen_at, clubs(last_activity_at)')
      .eq('user_id', userId)
      .eq('status', 'accepted')
      .then(({ data, error }) => {
        if (error) {
          console.error('Failed to check club activity:', error)
          return
        }
        const anyUnread = (data ?? []).some((row) => {
          const club = row.clubs as unknown as { last_activity_at: string } | null
          return club && club.last_activity_at > row.last_seen_at
        })
        setHasAnyClubUnread(anyUnread)
      })
  }, [userId])

  // Starts true when the server already gave us a list — even an
  // empty one is authoritative (genuinely no clubs exist yet), not a
  // signal to go fetch again client-side.
  const [clubsLoaded] = useState(true)
  const [createSheetOpen, setCreateSheetOpen] = useState(false)
  const [creatingClub, setCreatingClub] = useState(false)

  // Per-club-id results, computed once and cached — see
  // getImageBrightness in lib/image-brightness.ts. Separate from
  // imageFailedIds below: a photo can load fine but still fail
  // brightness analysis (CORS-tainted canvas), or fail to load at all
  // (broken URL) — those need different fallbacks, see the render below.
  const [imageBrightness, setImageBrightness] = useState<Record<string, 'dark' | 'light'>>({})
  const [imageFailedIds, setImageFailedIds] = useState<Record<string, boolean>>({})
  const { showToast } = useAppToast()

  // Search opens as a bottom sheet (see BottomSheet below) rather than
  // an inline bar pinned to the top of the page — queries the full
  // clubs table server-side each time, not just the handful already
  // loaded for the default grid, so it stays useful with far more
  // clubs than the grid ever shows. null results = no query run yet;
  // an empty array specifically means "searched, found nothing."
  const [clubSearchOpen, setClubSearchOpen] = useState(false)
  const [clubSearchQuery, setClubSearchQuery] = useState('')
  const [clubSearchResults, setClubSearchResults] = useState<Club[] | null>(null)
  const [searchingClubs, setSearchingClubs] = useState(false)

  const activeCategory = categories.find((c) => c.tag === activeTag)

  // Prefetches each currently visible club's route.
  useEffect(() => {
    clubs.slice(0, visibleClubCount).forEach((c) => router.prefetch(`/club/${c.slug}`))
  }, [clubs, visibleClubCount, router])

  useEffect(() => {
    clubSearchResults?.forEach((c) => router.prefetch(`/club/${c.slug}`))
  }, [clubSearchResults, router])

  // Analyzes each club photo's brightness once it appears in `clubs`,
  // so overlay text can switch to dark-on-light instead of always
  // assuming a dark photo needs white text.
  useEffect(() => {
    const toAnalyze = clubs
      .slice(0, visibleClubCount)
      .filter((c) => c.image && !(c.id in imageBrightness) && !imageFailedIds[c.id])

    if (toAnalyze.length === 0) return

    let cancelled = false

    async function analyze() {
      const results = await Promise.all(
        toAnalyze.map(async (c) => [c.id, await getImageBrightness(c.image!)] as const),
      )

      if (cancelled) return

      setImageBrightness((prev) => {
        const next = { ...prev }
        for (const [id, brightness] of results) next[id] = brightness
        return next
      })
    }

    analyze()

    return () => {
      cancelled = true
    }
  }, [clubs, visibleClubCount, imageBrightness, imageFailedIds])

  // Debounced server-side search, active only while the sheet is open —
  // matches title or description across the full table.
  useEffect(() => {
    if (!clubSearchOpen) return

    const trimmed = clubSearchQuery.trim()

    if (!trimmed) {
      setClubSearchResults(null)
      return
    }

    setSearchingClubs(true)

    const timeout = setTimeout(async () => {
      const supabase = createClient()

      const { data, error } = await supabase
        .from('clubs')
        .select('id, slug, title, description, image, member_count')
        .or(`title.ilike.%${trimmed}%,description.ilike.%${trimmed}%`)
        .order('member_count', { ascending: false })
        .limit(20)

      if (error) {
        console.error('Failed to search clubs:', error)
        setClubSearchResults([])
        setSearchingClubs(false)
        return
      }

      setClubSearchResults(data ?? [])
      setSearchingClubs(false)
    }, 300)

    return () => clearTimeout(timeout)
  }, [clubSearchQuery, clubSearchOpen])

  // Resets query/results once the sheet has closed.
  useEffect(() => {
    if (clubSearchOpen) return

    const timeout = setTimeout(() => {
      setClubSearchQuery('')
      setClubSearchResults(null)
    }, 300)

    return () => clearTimeout(timeout)
  }, [clubSearchOpen])

  async function handleLoadMoreClubs() {
    if (loadingMoreClubs || !hasMoreClubs) return

    setLoadingMoreClubs(true)

    const targetVisibleCount = visibleClubCount + CLUBS_PER_LOAD

    // We always try to keep one extra hidden club buffered. That extra
    // row tells us whether another Load more tile should remain.
    const wantedTotal = targetVisibleCount + 1
    const amountToFetch = Math.max(0, wantedTotal - clubs.length)

    let combined = clubs

    if (amountToFetch > 0) {
      const supabase = createClient()

      const { data, error } = await supabase
        .from('clubs')
        .select('id, slug, title, description, image, member_count')
        .order('member_count', { ascending: false })
        .range(clubs.length, clubs.length + amountToFetch - 1)

      if (error) {
        console.error('Failed to load more clubs:', error)
        setLoadingMoreClubs(false)
        showToast('Could not load more clubs — try again.')
        return
      }

      const existingIds = new Set(clubs.map((club) => club.id))
      const newClubs = (data ?? []).filter((club) => !existingIds.has(club.id))

      combined = [...clubs, ...newClubs]
      setClubs(combined)
    }

    const nextVisibleCount = Math.min(targetVisibleCount, combined.length)

    setVisibleClubCount(nextVisibleCount)
    setHasMoreClubs(combined.length > nextVisibleCount)
    setLoadingMoreClubs(false)
  }

  async function handleCreateClub({
    title,
    description,
    imageFile,
    invitees,
  }: {
    title: string
    description: string
    imageFile: File | null
    invitees: SearchedProfile[]
  }) {
    setCreatingClub(true)

    const supabase = createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setCreatingClub(false)
      showToast('Please sign in to create a club.')
      return
    }

    // Trailing random suffix disambiguates two clubs sharing a title —
    // simplest way to guarantee slug uniqueness client-side without an
    // extra round trip to check for collisions first.
    const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Math.random().toString(36).slice(2, 7)}`

    let imageUrl: string | null = null

    if (imageFile) {
      const path = `${user.id}/${Date.now()}-${imageFile.name}`

      const { error: uploadError } = await supabase.storage
        .from('club-images')
        .upload(path, imageFile, {
          upsert: true,
          contentType: imageFile.type,
        })

      if (uploadError) {
        console.error('Failed to upload club image:', uploadError)
        setCreatingClub(false)
        showToast('Could not upload that photo — try again.')
        return
      }

      const { data: publicUrlData } = supabase.storage
        .from('club-images')
        .getPublicUrl(path)

      imageUrl = publicUrlData.publicUrl
    }

    const { data: inserted, error: insertError } = await supabase
      .from('clubs')
      .insert({
        title,
        description,
        image: imageUrl,
        slug,
        created_by: user.id,
      })
      .select('id, slug, title, description, image, member_count')
      .single()

    setCreatingClub(false)

    if (insertError || !inserted) {
      console.error('Failed to create club:', insertError)
      showToast('Could not create the club — try again.')
      return
    }

    // Keep the newly created club visible at the front without throwing
    // away the clubs that were already loaded.
    setClubs((prev) => [
      inserted,
      ...prev.filter((club) => club.id !== inserted.id),
    ])

    setVisibleClubCount((count) => count + 1)
    setCreateSheetOpen(false)

    // Invites are sent one at a time and don't block the success toast
    // on failure — a partial invite failure shouldn't make the whole
    // create feel like it failed when the club itself saved fine.
    if (invitees.length > 0) {
      const results = await Promise.all(
        invitees.map((invitee) =>
          inviteClubMember(supabase, {
            clubId: inserted.id,
            actorId: user.id,
            inviteeId: invitee.id,
          }),
        ),
      )

      const failedCount = results.filter((r) => r.error).length

      if (failedCount > 0) {
        console.error(
          `Failed to send ${failedCount} of ${invitees.length} club invite(s)`,
        )
      }
    }

    showToast('Club created')
  }

  // Tells BottomNav to switch to its dark theme while viewing a category
  // (full-bleed dark card, same treatment as Discover) — this is client
  // state, not a route change, so pathname alone can't signal it.
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('nav-theme', {
        detail: Boolean(activeTag),
      }),
    )

    return () =>
      window.dispatchEvent(
        new CustomEvent('nav-theme', {
          detail: false,
        }),
      )
  }, [activeTag])

  // Hides BottomNav entirely while viewing a category.
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('nav-hidden', {
        detail: Boolean(activeTag),
      }),
    )

    return () =>
      window.dispatchEvent(
        new CustomEvent('nav-hidden', {
          detail: false,
        }),
      )
  }, [activeTag])

  // Closes the search sheet if someone swaps back to categories while
  // it's open.
  useEffect(() => {
    if (!showingClubs) setClubSearchOpen(false)
  }, [showingClubs])

  // Fetches full recipe data only for the specific recipes in this
  // category — not the whole table — the moment someone actually opens
  // it, rather than upfront for every recipe in the app.
  useEffect(() => {
    if (!activeTag) return

    const matchingIds = recipes
      .filter((r) => r.tags.includes(activeTag))
      .map((r) => r.id)

    setLoadCategoryError(null)
    setLoadingCategory(true)

    if (matchingIds.length === 0) {
      setFullRecipes([])
      setLoadingCategory(false)
      return
    }

    let cancelled = false

    async function load() {
      const supabase = createClient()

      const [
        { data: recipeRows, error: recipeError },
        { data: pantryItems },
        { data: groceryRows },
        { data: freshPassedRows },
      ] = await Promise.all([
        supabase.from('recipes').select('*').in('id', matchingIds),
        supabase.from('pantry_items').select('name').eq('user_id', userId),
        supabase.from('grocery_list').select('name').eq('user_id', userId),
        supabase.from('recipe_passes').select('recipe_id').eq('user_id', userId),
      ])

      if (cancelled) return

      if (recipeError) {
        setLoadCategoryError('Could not load these recipes — please try again.')
        setLoadingCategory(false)
        return
      }

      const freshPassedIds = new Set(
        (freshPassedRows ?? []).map((r) => r.recipe_id),
      )

      const unpassedRows = (recipeRows ?? []).filter(
        (r) => !freshPassedIds.has(r.id),
      )

      const authorIds = [
        ...new Set(unpassedRows.map((r) => r.user_id)),
      ]

      const { data: authors } = authorIds.length
        ? await supabase
          .from('profiles')
          .select('id, name, handle, level, image')
          .in('id', authorIds)
        : { data: [] }

      if (cancelled) return

      const authorMap = Object.fromEntries(
        (authors ?? []).map((a) => [a.id, a]),
      )

      const enriched = unpassedRows.map((r) => ({
        ...r,
        match_percent: computeMatchPercent(
          r.ingredients ?? [],
          pantryItems ?? [],
        ),
        ownership: getIngredientOwnership(
          r.ingredients ?? [],
          pantryItems ?? [],
        ),
        images: r.images ?? [],
        pairings: r.pairings ?? [],
        isOwner: false,
        reviews: [],
        myReview: null,
        authorNote: null,
        author:
          authorMap[r.user_id] ?? {
            id: r.user_id,
            name: 'Unknown',
            handle: null,
            level: '',
            image: null,
          },
      })) as FullRecipe[]

      setFullRecipes(enriched)
      setExistingGroceryNames(
        (groceryRows ?? []).map((g) => g.name),
      )
      setLoadingCategory(false)
    }

    load()

    return () => {
      cancelled = true
    }
  }, [activeTag, recipes, userId])

  if (activeTag && activeCategory) {
    return (
      <div className="fixed inset-0 z-10 flex justify-center bg-background">
        <div className="h-full w-full max-w-lg">
          {loadCategoryError ? (
            <div className="relative flex h-full flex-col items-center justify-center gap-2 text-center">
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                aria-label="All categories"
                className="absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] flex size-10 items-center justify-center rounded-full border border-border bg-background text-foreground"
              >
                <ArrowLeft size={18} />
              </button>

              <p className="text-foreground">
                {loadCategoryError}
              </p>
            </div>
          ) : loadingCategory ? (
            <div className="flex h-full flex-col animate-pulse">
              <div className="relative flex items-center justify-center px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
                <button
                  type="button"
                  onClick={() => setActiveTag(null)}
                  aria-label="All categories"
                  className="absolute left-3 flex size-10 items-center justify-center rounded-full border border-border bg-background text-foreground"
                >
                  <ArrowLeft size={18} />
                </button>

                <p className="text-foreground">
                  {activeCategory.title}
                </p>
              </div>

              <div className="flex-1 px-4 pb-4">
                <div className="h-full rounded-3xl bg-secondary" />
              </div>
            </div>
          ) : (
            <RecipeSwipeDeck
              recipes={fullRecipes}
              userId={userId}
              isPremium={isPremium}
              unlockedIds={unlockedIds}
              savesRemaining={savesRemaining}
              savesResetAt={savesResetAt}
              unlocksRemaining={unlocksRemaining}
              unlocksResetAt={unlocksResetAt}
              existingGroceryNames={existingGroceryNames}
              currentUserImage={currentUserImage}
              emptyTitle="Clean plate"
              emptyDescription="You’ve seen everything here for now."
              showFilters={false}
              headerTitle={activeCategory.title}
              onHeaderBack={() => setActiveTag(null)}
            />
          )}
        </div>
      </div>
    )
  }

  function renderClubTile(club: Club) {
    const tint = tintForTitle(club.title)

    // A photo counts as "showing" only once it's loaded successfully —
    // imageFailedIds flips true on the <img> onError below, at which
    // point this falls back to the same tint-background treatment as a
    // club with no photo at all.
    const hasVisibleImage = Boolean(club.image) && !imageFailedIds[club.id]
    const brightness = imageBrightness[club.id] ?? 'dark'

    const textClass = hasVisibleImage
      ? brightness === 'light'
        ? 'text-neutral-900'
        : 'text-white'
      : tint.title

    const subtextClass = hasVisibleImage
      ? brightness === 'light'
        ? 'text-neutral-900/70'
        : 'text-white/80'
      : tint.subtitle

    return (
      <button
        key={club.id}
        onClick={() => router.push(`/club/${club.slug}`)}
        className={`relative aspect-[3/4] rounded-2xl overflow-hidden p-4 flex flex-col justify-between text-left ${tint.bg}`}
      >
        {hasVisibleImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={club.image!}
            alt=""
            className="absolute inset-0 size-full object-cover"
            onError={() =>
              setImageFailedIds((prev) => ({
                ...prev,
                [club.id]: true,
              }))
            }
          />
        ) : (
          <Users size={72} strokeWidth={1.5} className={tint.icon} />
        )}

        {(club.hasUnread || club.isMember) && (
          <div className="pointer-events-none absolute right-2 top-2 z-10 flex items-center gap-2">
            {club.hasUnread && (
              <span
                aria-label="New activity"
                className="size-2.5 rounded-full bg-destructive ring-2 ring-white"
              />
            )}

            {club.isMember && (
              <span
                className={`-rotate-6 rounded-md border-2 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-widest ${textClass} border-current`}
              >
                Joined
              </span>
            )}
          </div>
        )}

        <div className={`relative z-10 ${(club.hasUnread || club.isMember) ? 'pr-20' : ''}`}>
          <p className={`font-serif text-2xl font-light leading-[1.05] tracking-tight text-balance ${textClass}`}>
            {club.title}
          </p>

          {club.description && (
            <p className={`text-xs mt-1 line-clamp-2 ${subtextClass}`}>
              {club.description}
            </p>
          )}
        </div>
      </button>
    )
  }

  if (!SHOW_CLUBS) {
    return <ExplorePicker moods={categories} chosen={chosenTag} userId={userId} onChoose={setChosenTag} onOpen={setActiveTag} />
  }

  return (
    <div className="relative">
      <div style={{ perspective: 1200 }} className="p-4">
        <AnimatePresence mode="wait" initial={false}>
          {showingClubs ? (
            <motion.div
              key="clubs"
              initial={{ rotateY: -90, opacity: 0 }}
              animate={{ rotateY: 0, opacity: 1 }}
              exit={{ rotateY: 90, opacity: 0 }}
              transition={{
                duration: 0.3,
                ease: [0.4, 0.1, 0.2, 1],
              }}
              className="grid grid-cols-2 gap-3"
            >
              {clubs
                .slice(0, visibleClubCount)
                .map(renderClubTile)}

              {hasMoreClubs && (
                <button
                  type="button"
                  onClick={handleLoadMoreClubs}
                  disabled={loadingMoreClubs}
                  className="relative aspect-[3/4] rounded-2xl overflow-hidden p-4 flex flex-col items-center justify-center gap-1.5 bg-secondary text-secondary-foreground disabled:opacity-60"
                >
                  {loadingMoreClubs ? (
                    <BobbingDots />
                  ) : (
                    <>
                      <Plus size={22} />

                      <span className="text-sm font-normal">
                        Load more
                      </span>
                    </>
                  )}
                </button>
              )}

              {clubsLoaded && clubs.length === 0 ? (
                <div className="col-span-2 flex min-h-[60vh] flex-col items-center justify-center gap-0.5 text-center">
                  <p className="text-base font-semibold text-foreground">
                    No clubs yet
                  </p>

                  <p className="text-sm text-muted-foreground">
                    Be the first to start one.
                  </p>
                </div>
              ) : null}
            </motion.div>
          ) : (
            <motion.div
              key="categories"
              initial={{ rotateY: -90, opacity: 0 }}
              animate={{ rotateY: 0, opacity: 1 }}
              exit={{ rotateY: 90, opacity: 0 }}
              transition={{
                duration: 0.3,
                ease: [0.4, 0.1, 0.2, 1],
              }}
              className="grid grid-cols-2 gap-3"
            >
              {categories.map((category, idx) => {
                const Icon = category.icon
                const tint = TINTS[idx % TINTS.length]

                return (
                  <button
                    key={category.tag}
                    onClick={() => setActiveTag(category.tag)}
                    className={`relative aspect-[3/4] rounded-2xl overflow-hidden p-4 flex flex-col justify-between text-left ${tint.bg}`}
                  >
                    {/* a round plate peeking in from the corner; the icon stays as the fallback */}
                    {category.photo ? (
                      <span className="absolute -right-8 -top-7 size-[9.25rem] overflow-hidden rounded-full">
                        <Image src={category.photo} alt="" fill sizes="148px" className="object-cover" />
                      </span>
                    ) : (
                      <Icon size={72} strokeWidth={1.5} className={tint.icon} />
                    )}

                    <div className="relative mt-auto">
                      <p className={`font-serif text-2xl font-light leading-[1.05] tracking-tight text-balance ${tint.title}`}>
                        {category.title}
                      </p>

                      <p className={`text-xs mt-1 ${tint.subtitle}`}>
                        {category.subtitle}
                      </p>
                    </div>
                  </button>
                )
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Matches the app's floating-menu structure (see
         groceries-floating-menu.tsx / saved-filter-menu.tsx) — same
         wrapper (flex justify-end inside a max-w-lg row), same z-50,
         same size-14 main button, same satellite x/y-offset +
         transitionDelay pop-out. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.5rem))] z-50 flex justify-center">
        <div className="flex w-full max-w-lg justify-end px-4">
          <div className="pointer-events-auto relative">
            <button
              type="button"
              onClick={() => setCreateSheetOpen(true)}
              aria-label="Create a club"
              tabIndex={showingClubs ? 0 : -1}
              aria-hidden={!showingClubs}
              style={{
                transform: showingClubs
                  ? 'translate(0px, -88px) scale(1)'
                  : 'translate(0px, 0px) scale(0.4)',
                transitionDelay: showingClubs ? '0ms' : '0ms',
              }}
              className={`absolute bottom-0 right-0 flex size-12 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-lg transition-all duration-300 ease-out motion-reduce:transition-none ${showingClubs
                ? 'opacity-100'
                : 'pointer-events-none opacity-0'
                }`}
            >
              <Plus size={18} />
            </button>

            <button
              type="button"
              onClick={() => setClubSearchOpen(true)}
              aria-label="Search clubs"
              tabIndex={showingClubs ? 0 : -1}
              aria-hidden={!showingClubs}
              style={{
                transform: showingClubs
                  ? 'translate(-62px, -62px) scale(1)'
                  : 'translate(0px, 0px) scale(0.4)',
                transitionDelay: showingClubs ? '40ms' : '0ms',
              }}
              className={`absolute bottom-0 right-0 flex size-12 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-lg transition-all duration-300 ease-out motion-reduce:transition-none ${showingClubs
                ? 'opacity-100'
                : 'pointer-events-none opacity-0'
                }`}
            >
              <Search size={17} />
            </button>

            <button
              type="button"
              onClick={() => setShowingClubs((v) => !v)}
              aria-label={
                showingClubs
                  ? 'Show recipe categories'
                  : 'Show clubs'
              }
              aria-expanded={showingClubs}
              className="relative flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl transition-transform duration-300 ease-out active:scale-95 motion-reduce:transition-none"
            >
              <span className="relative flex items-center justify-center">
                <RefreshCw
                  size={20}
                  className={`transition-all duration-300 motion-reduce:transition-none ${showingClubs
                    ? 'scale-50 rotate-90 opacity-0'
                    : 'scale-100 rotate-0 opacity-100'
                    }`}
                />

                <Soup
                  size={20}
                  className={`absolute transition-all duration-300 motion-reduce:transition-none ${showingClubs
                    ? 'scale-100 rotate-0 opacity-100'
                    : 'scale-50 -rotate-90 opacity-0'
                    }`}
                />
              </span>

              {!showingClubs && hasAnyClubUnread && (
                // Only shown while looking at categories — its job is
                // to pull you toward clubs when there's something new;
                // once you've swapped over, the per-tile dots (see
                // renderClubTile) already communicate that directly.
                <span
                  aria-label="New club activity"
                  className="absolute right-1 top-1 size-3 rounded-full bg-destructive ring-2 ring-primary"
                />
              )}
            </button>
          </div>
        </div>
      </div>

      <CreateClubSheet
        open={createSheetOpen}
        onClose={() => setCreateSheetOpen(false)}
        onCreate={handleCreateClub}
        submitting={creatingClub}
        userId={userId}
      />

      <BottomSheet
        open={clubSearchOpen}
        onClose={() => setClubSearchOpen(false)}
        title="Search clubs"
        minHeightVh={70}
      >
        <div className="flex flex-col gap-3 pb-2">
          <input
            autoFocus
            value={clubSearchQuery}
            onChange={(e) => setClubSearchQuery(e.target.value)}
            placeholder="Search a club or topic"
            className="rounded-full border border-border bg-card px-4 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />

          {searchingClubs ? (
            <BobbingDots className="px-2 py-1" />
          ) : clubSearchQuery.trim() &&
            clubSearchResults?.length === 0 ? (
            <p className="px-1 text-sm text-muted-foreground">
              No clubs match that search.
            </p>
          ) : clubSearchResults &&
            clubSearchResults.length > 0 ? (
            <div className="flex flex-col gap-1">
              {clubSearchResults.map((club) => (
                <button
                  key={club.id}
                  onClick={() => router.push(`/club/${club.slug}`)}
                  className="w-full rounded-lg px-2 py-2 text-left hover:bg-secondary"
                >
                  <p className="text-sm font-medium text-foreground">
                    {club.title}
                  </p>

                  {club.description && (
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                      {club.description}
                    </p>
                  )}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </BottomSheet>
    </div>
  )
}
