'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Loader2, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { getIngredientOwnership } from '@/lib/match'
import { computeDailyLimit } from '@/lib/tokens'
import { computeRecipeNutrition } from '@/lib/recipe-nutrition'
import { appliancesNeeded, BackButton, FACTS, FullPhoto, IconOverPlate, PlateShade, SaveIcon, UnlockBar, usePlateIsLight, useTitleBar } from '@/components/recipe-parts'
import RecipeNutritionPreview from '@/components/recipe-form/recipe-nutrition-preview'
import type { RecipeIngredientSubstitution } from '@/components/recipe-ingredients-list'
import ScalableRecipeIngredients from '@/components/scalable-recipe-ingredients'
import RecipePhotoGallery from '@/components/recipe-photo-gallery'
import RecipeInstructionsList from '@/components/recipe-instructions-list'
import { LockedIngredientsSkeleton, LockedInstructionsSkeleton } from '@/components/recipe-locked-skeleton'
import type { PinnedReview } from '@/components/recipe-image-review-tags'
import RecipeTips from '@/components/recipe-tips'
import ProfileTriggerButton from '@/components/profile-trigger-button'
import CreateRecipeForm from '@/components/create-recipe-form'

import BottomSheet from '@/components/bottom-sheet'
import RecipePairingsList from '@/components/recipe-pairings-list'
import { leaveRecipeCollaboration, joinNames } from '@/lib/collab'

type Author = { id: string; name: string; handle: string | null; level: string; image: string | null }

type PairingDraft = {
  type: 'Side' | 'Drink' | 'Music'
  label: string
  matchedRecipe?: {
    id: string
    title: string
    image: string | null
    user_id?: string
    ownerName?: string | null
    ownerHandle?: string | null
  } | null

  artist?: string
  artworkUrl?: string
  previewUrl?: string
  storeUrl?: string
}

type RecipeDetail = {
  id: string
  title: string
  image: string
  /** Optional square crop, centred on the dish. Without it the photo is used. */
  plate_image?: string | null
  images: string[] | null
  time_minutes: number
  difficulty: string
  appliances: string[] | null
  ingredients: { id?: string; name: string; amount?: string; quantity?: number; unit?: string }[]
  steps: string[]
  user_id: string
  author: Author
  /** Everyone who's accepted a co-ownership invite on this recipe —
   * pending invites never show up here (see lib/collab.ts). Empty for
   * a solo recipe. */
  coOwners: Pick<Author, 'id' | 'name' | 'image'>[]
  servings: number | null
  spice_level: string | null
  tags: string[] | null
  pairings: PairingDraft[] | null
  calories_per_serving: number | null
  protein_g_per_serving: number | null
  carbs_g_per_serving: number | null
  fat_g_per_serving: number | null
  nutrition_incomplete: boolean | null
}

type Props = {
  recipeId: string
  viewerId: string
  onBack: () => void
  // Optional — lets a parent (e.g. the Saved page's grid) know a recipe
  // was unlocked from inside this sheet, so it can update its own stale
  // copy of that recipe's unlocked status (the "Locked" badge on the
  // grid card behind this sheet otherwise has no way to find out).
  onUnlock?: (recipeId: string) => void
  // Optional — lets a parent (e.g. the Profile grid) know this recipe
  // was edited or deleted from inside this sheet, so it can refresh its
  // own stale copy of the recipe list.
  onChanged?: () => void
}

/** Shows a recipe's full content inline inside a bottom sheet, instead
 * of navigating to the standalone recipe page. Mirrors the standalone
 * page's image overlays (match %, star rating, comments), author link,
 * and lock gating (own it / unlocked it / premium) — this used to skip
 * that gating entirely on the theory that it was "just a quick look,"
 * but it rendered the complete ingredients and instructions either way,
 * which made it a real bypass of the paywall via Profile/Saved rather
 * than an actual preview. The locked state here stays lighter than the
 * full page's (no token count, no inline unlock button) since the
 * actual unlock action still lives there, one tap away. */
export default function RecipeSheetContent({ recipeId, viewerId, onBack, onUnlock, onChanged }: Props) {
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null)
  const [
    substitutions,
    setSubstitutions,
  ] = useState<RecipeIngredientSubstitution[]>([])
  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  // Bumped after a successful edit to re-run the load effect below, so
  // the view underneath reflects the change immediately instead of
  // showing stale data until the sheet is closed and reopened.
  const [reloadKey, setReloadKey] = useState(0)
  const [ownership, setOwnership] = useState<boolean[]>([])
  const [reviews, setReviews] = useState<PinnedReview[]>([])
  const [authorNote, setAuthorNote] = useState<PinnedReview | null>(null)
  const [currentUserImage, setCurrentUserImage] = useState<string | null>(null)
  const [currentUserName, setCurrentUserName] = useState<string>('Unknown')
  // Whether the current viewer (not the recipe's author) can see the
  // full ingredients/photos/instructions — same three-way check as the
  // standalone recipe page: own it, have unlocked it individually, or
  // have an active premium subscription.
  const [canViewFull, setCanViewFull] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [savesRemaining, setSavesRemaining] = useState(0)
  const [unlocksRemaining, setUnlocksRemaining] = useState(0)
  const [actionError, setActionError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [photoOpen, setPhotoOpen] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const plateRef = useRef<HTMLSpanElement>(null)
  const plateIsLight = usePlateIsLight(plateRef, loading ? undefined : recipe?.id)
  const bar = useTitleBar(titleRef, !loading && mode === 'view')

  const [
    pairedRecipeId,
    setPairedRecipeId,
  ] = useState<string | null>(null)

  // Tracks the ingredient list as currently affected by any "use this
  // substitution" swaps made in RecipeIngredientsList — null until that
  // component reports in (it fires once on mount with the unswapped
  // list), so nutrition below falls back to recipe.ingredients until
  // then.
  const [
    substitutedIngredients,
    setSubstitutedIngredients,
  ] = useState<RecipeDetail['ingredients'] | null>(null)
  const [
    hasActiveSubstitution,
    setHasActiveSubstitution,
  ] = useState(false)

  // "I made this" — total cooks across everyone, and how many of those
  // are the current viewer's own.
  const [totalCooks, setTotalCooks] = useState(0)
  const [timesCooked, setTimesCooked] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    // A different recipe (or a reload of this one) invalidates any
    // substitution swaps made against the previous ingredient list.
    setSubstitutedIngredients(null)
    setHasActiveSubstitution(false)

    async function load() {
      const supabase = createClient()
      const [
        { data: recipeRow },
        { data: pantryItems },
        { data: reviewRows },
        { data: unlockRow },
        { data: savedRow },
        { data: viewerLimitProfile },
        {
          data: substitutionRows,
          error: substitutionError,
        },
        { count: totalCooksCount },
        { count: myTimesCookedCount },
      ] = await Promise.all([
        supabase
          .from('recipes')
          .select('*')
          .eq('id', recipeId)
          .single(),
        supabase.from('pantry_items').select('name').eq('user_id', viewerId),
        supabase.from('reviews').select('*').eq('recipe_id', recipeId),
        supabase.from('unlocked_recipes').select('recipe_id').eq('user_id', viewerId).eq('recipe_id', recipeId).maybeSingle(),
        supabase.from('saved_recipes').select('recipe_id').eq('user_id', viewerId).eq('recipe_id', recipeId).maybeSingle(),
        supabase
          .from('profiles')
          .select('is_premium, daily_saves_used, saves_reset_at, daily_unlocks_used, unlocks_reset_at')
          .eq('id', viewerId)
          .single(),
        supabase
          .from('recipe_ingredient_substitutions')
          .select(
            'id, ingredient_id, title, note, sort_order',
          )
          .eq('recipe_id', recipeId)
          .order('sort_order', {
            ascending: true,
          }),
        supabase
          .from('recipe_cooks')
          .select('id', { count: 'exact', head: true })
          .eq('recipe_id', recipeId),
        supabase
          .from('recipe_cooks')
          .select('id', { count: 'exact', head: true })
          .eq('recipe_id', recipeId)
          .eq('user_id', viewerId),
      ])

      if (substitutionError) {
        console.error(
          'Failed to load recipe substitutions:',
          substitutionError,
        )
      }

      const substitutionIds = (
        substitutionRows ?? []
      ).map((row) => row.id)

      const {
        data: substitutionItemRows,
        error: substitutionItemsError,
      } =
        substitutionIds.length > 0
          ? await supabase
            .from(
              'recipe_ingredient_substitution_items',
            )
            .select(
              'id, substitution_id, ingredient_name, quantity, unit, sort_order',
            )
            .in(
              'substitution_id',
              substitutionIds,
            )
            .order('sort_order', {
              ascending: true,
            })
          : {
            data: [],
            error: null,
          }

      if (substitutionItemsError) {
        console.error(
          'Failed to load substitution items:',
          substitutionItemsError,
        )
      }

      // Author and reviewer profiles depend on the rows above, so they
      // can't join the Promise.all — quick follow-up queries instead.
      const allReviews = reviewRows ?? []
      const reviewerIds = [...new Set(allReviews.map((r) => r.user_id))]
      const [
        { data: authorProfile },
        { data: reviewerProfiles },
        { data: viewerProfile },
        { data: coOwnerRows },
      ] = await Promise.all([
        recipeRow
          ? supabase.from('profiles').select('id, name, handle, level, image').eq('id', recipeRow.user_id).single()
          : Promise.resolve({ data: null }),
        reviewerIds.length
          ? supabase.from('profiles').select('id, name, image').in('id', reviewerIds)
          : Promise.resolve({ data: [] as { id: string; name: string; image: string | null }[] }),
        supabase.from('profiles').select('name, image').eq('id', viewerId).single(),
        // recipe_co_owners has two FKs to profiles (user_id, invited_by),
        // so the embed needs the explicit constraint name below —
        // otherwise PostgREST can't disambiguate and the embed silently
        // comes back empty, which was locking the recipe for its own
        // co-owners (isViewerCoOwner below always resolved to false).
        recipeRow
          ? supabase
            .from('recipe_co_owners')
            .select('user_id, profiles!recipe_co_owners_user_id_fkey(id, name, image)')
            .eq('recipe_id', recipeRow.id)
            .eq('status', 'accepted')
          : Promise.resolve({ data: [] as { user_id: string; profiles: { id: string; name: string; image: string | null } | null }[] }),
      ])

      const acceptedCoOwners = (coOwnerRows ?? [])
        .map((row) => row.profiles)
        .filter((p): p is { id: string; name: string; image: string | null } => p != null)
      const isViewerCoOwner = acceptedCoOwners.some((c) => c.id === viewerId)

      if (cancelled) return

      const reviewerProfileMap = Object.fromEntries((reviewerProfiles ?? []).map((p) => [p.id, p]))
      const resolvedCurrentUserImage = reviewerProfileMap[viewerId]?.image ?? viewerProfile?.image ?? null
      const resolvedCurrentUserName = reviewerProfileMap[viewerId]?.name ?? viewerProfile?.name ?? 'Unknown'

      const withNames: PinnedReview[] = allReviews.map((r) => ({
        ...r,
        reviewerName: r.user_id === viewerId ? resolvedCurrentUserName : (reviewerProfileMap[r.user_id]?.name ?? 'Unknown'),
        reviewerImage: r.user_id === viewerId ? resolvedCurrentUserImage : (reviewerProfileMap[r.user_id]?.image ?? null),
      }))

      setRecipe(
        recipeRow
          ? {
            ...recipeRow,
            author: authorProfile ?? { id: recipeRow.user_id, name: 'Unknown', handle: null, level: '', image: null },
            coOwners: acceptedCoOwners,
          }
          : null,
      )
      setSubstitutions(
        (substitutionRows ?? []).map((row) => ({
          id: row.id,
          ingredientId: row.ingredient_id,
          items: (
            substitutionItemRows ?? []
          )
            .filter(
              (item) =>
                item.substitution_id === row.id,
            )
            .map((item) => ({
              id: item.id,
              name: item.ingredient_name,
              quantity:
                item.quantity == null
                  ? undefined
                  : Number(item.quantity),
              unit: item.unit ?? undefined,
            })),
        })),
      )
      // Locked by default even for premium accounts now — see the
      // matching note in recipe-swipe-deck.tsx. Owning it, co-owning it
      // (once accepted), or having individually unlocked it still
      // grants access; premium alone no longer does.
      setCanViewFull(
        recipeRow?.user_id === viewerId ||
        isViewerCoOwner ||
        Boolean(unlockRow),
      )
      setIsSaved(Boolean(savedRow))
      const isPremium = Boolean(viewerLimitProfile?.is_premium)
      const savesLimit = computeDailyLimit(
        { used: viewerLimitProfile?.daily_saves_used ?? 0, resetAt: viewerLimitProfile?.saves_reset_at ?? null },
        'save',
        isPremium,
      )
      const unlocksLimit = computeDailyLimit(
        { used: viewerLimitProfile?.daily_unlocks_used ?? 0, resetAt: viewerLimitProfile?.unlocks_reset_at ?? null },
        'unlock',
        isPremium,
      )
      setSavesRemaining(savesLimit.remaining)
      setUnlocksRemaining(unlocksLimit.remaining)
      setOwnership(getIngredientOwnership(recipeRow?.ingredients ?? [], pantryItems ?? []))
      setReviews(withNames.filter((r) => !r.is_author_note))
      setAuthorNote(withNames.find((r) => r.is_author_note) ?? null)
      setCurrentUserImage(resolvedCurrentUserImage)
      setCurrentUserName(resolvedCurrentUserName)
      setTotalCooks(totalCooksCount ?? 0)
      setTimesCooked(myTimesCookedCount ?? 0)
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [recipeId, viewerId, reloadKey])

  const isOwner = recipe?.user_id === viewerId
  const isCoOwner = Boolean(recipe?.coOwners.some((c) => c.id === viewerId))
  const canEditRecipe = isOwner || isCoOwner
  // Everyone besides the recipe's original author, credited by name —
  // "You" in place of the viewer's own name when they're one of the
  // co-owners. Empty for a solo recipe (nothing extra to show past the
  // author's own name).
  const otherCreditedNames = recipe
    ? recipe.coOwners.map((c) => (c.id === viewerId ? 'You' : c.name))
    : []

  const recalculatedNutrition = recipe
    ? computeRecipeNutrition(
      (substitutedIngredients ?? recipe.ingredients)
        .filter((ingredient) =>
          ingredient.name.trim(),
        )
        .map((ingredient) => ({
          name: ingredient.name.trim(),
          quantity:
            Number(ingredient.quantity) || 0,
          unit: ingredient.unit ?? 'piece',
        })),
      recipe.servings ?? 1,
    )
    : null

  const hasSavedNutrition =
    recipe != null &&
    !hasActiveSubstitution &&
    recipe.calories_per_serving != null &&
    recipe.protein_g_per_serving != null &&
    recipe.carbs_g_per_serving != null &&
    recipe.fat_g_per_serving != null

  const recipeNutrition = hasSavedNutrition
    ? {
      caloriesPerServing:
        recipe.calories_per_serving ?? 0,
      proteinGPerServing:
        recipe.protein_g_per_serving ?? 0,
      carbsGPerServing:
        recipe.carbs_g_per_serving ?? 0,
      fatGPerServing:
        recipe.fat_g_per_serving ?? 0,
      skippedIngredients:
        // The saved numbers already cover everything unless they were marked incomplete.
        recipe.nutrition_incomplete ? recalculatedNutrition?.skippedIngredients ?? [] : [],
    }
    : recalculatedNutrition

  async function handleSave() {
    if (!recipe) return
    setActionError(null)
    const supabase = createClient()
    if (isSaved) {
      const { error } = await supabase.from('saved_recipes').delete().eq('user_id', viewerId).eq('recipe_id', recipe.id)
      if (error) setActionError('Could not remove this recipe. Please try again.')
      else setIsSaved(false)
      return
    }
    const { data, error } = await supabase.rpc('save_recipe', { p_recipe_id: recipe.id })
    if (!error && data?.success) {
      if (!isSaved && !data.already_saved) setSavesRemaining((n) => Math.max(0, n - 1))
      setIsSaved(true)
    } else if (data?.error === 'save_limit') {
      setActionError("You've used all your saves for now.")
    } else {
      setActionError('Could not save this recipe. Please try again.')
    }
  }

  async function handleUnlock() {
    if (!recipe) return
    setActionError(null)
    const supabase = createClient()
    const { data, error } = await supabase.rpc('unlock_recipe', { p_recipe_id: recipe.id })
    if (!error && data?.success) {
      if (!data.already_unlocked) setUnlocksRemaining((n) => Math.max(0, n - 1))
      setCanViewFull(true)
      onUnlock?.(recipe.id)
    } else if (data?.error === 'no_unlocks') {
      setActionError("You're out of unlocks for now.")
    } else {
      setActionError('Could not unlock this recipe. Please try again.')
    }
  }

  async function handleDelete() {
    if (!recipe) return
    setDeleting(true)
    setDeleteError(null)
    const supabase = createClient()

    // Asymmetric on purpose, same as the joint cooked-post version: the
    // original owner can fully delete the recipe; a co-owner can only
    // remove themselves from it (leaveRecipeCollaboration), leaving the
    // recipe intact for the original owner.
    const { error } = isCoOwner
      ? await leaveRecipeCollaboration(supabase, { recipeId: recipe.id, coOwnerId: viewerId })
      : await supabase.from('recipes').delete().eq('id', recipe.id)

    setDeleting(false)

    if (error) {
      console.error('Failed to delete/leave recipe:', error)
      setDeleteError(
        isCoOwner
          ? 'Could not leave this recipe. Please try again.'
          : 'Could not delete this recipe. Please try again.',
      )
      return
    }

    setMenuOpen(false)
    setConfirmingDelete(false)
    onChanged?.()
    onBack()
  }

  if (mode === 'edit' && recipe) {
    return (
      <CreateRecipeForm
        mode="edit"
        recipeId={recipe.id}
        userId={viewerId}
        authorName={recipe.author.name}
        authorImage={recipe.author.image}
        authorLevel={recipe.author.level}
        initialRecipe={{
          title: recipe.title,
          image: recipe.image,
          plate_image: recipe.plate_image,
          images: recipe.images,
          time_minutes: recipe.time_minutes,
          servings: recipe.servings,
          difficulty: recipe.difficulty,
          spice_level: recipe.spice_level,
          appliances: recipe.appliances,
          tags: recipe.tags,
          ingredients: recipe.ingredients,
          steps: recipe.steps,
          pairings: recipe.pairings,
        }}
        onBack={() => setMode('view')}
        onClose={() => setMode('view')}
        onSaved={() => {
          onChanged?.()
          setReloadKey((k) => k + 1)
        }}
      />
    )
  }

  return (
    <div className="flex w-full min-w-0 flex-col">
      {loading || !recipe ? (
        <>
          <div className="pt-[max(0.75rem,env(safe-area-inset-top))] -ml-3"><BackButton onClick={onBack} /></div>
          <div className="mt-6 flex flex-col gap-4 animate-pulse">
            <div className="mx-auto aspect-square w-4/5 rounded-full bg-secondary" />
            <div className="h-8 w-2/3 rounded-full bg-secondary" />
            <div className="h-4 w-1/3 rounded-full bg-secondary" />
          </div>
        </>
      ) : (
        <>
          {/* Stays in reach however far you scroll */}
          <div className="pointer-events-none sticky top-0 z-30 h-0">
            {/* The small title bar, once the big title has scrolled away */}
            <div
              ref={bar.barRef}
              aria-hidden
              style={{ opacity: bar.solid }}
              className={`absolute -inset-x-6 top-0 bg-background pb-2 pl-[4.75rem] pr-20 pt-[max(0.75rem,env(safe-area-inset-top))] ${bar.solid > 0.5 ? 'pointer-events-auto' : ''}`}
            >
              <span className={`block truncate font-serif text-xl font-light leading-[2.75rem] text-foreground transition-opacity duration-200 ${bar.past ? 'opacity-100' : 'opacity-0'}`}>{recipe.title}</span>
            </div>
            <div className="absolute -inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] flex justify-between">
              <BackButton onClick={onBack} plateRef={plateRef} />
              {!canEditRecipe && canViewFull && (
                <SaveIcon plateRef={plateRef} saved={isSaved} canSave={savesRemaining > 0} onSave={handleSave} />
              )}
              {canEditRecipe && (
                <div className="pointer-events-auto relative">
                  <IconOverPlate plateRef={plateRef} onClick={() => setMenuOpen((o) => !o)} aria-label="Recipe options" aria-expanded={menuOpen}>
                    <MoreHorizontal size={21} strokeWidth={1.5} />
                  </IconOverPlate>

                  {menuOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                      <div className="absolute right-0 top-[calc(100%+6px)] z-20 w-52 rounded-3xl border border-border bg-background p-2 shadow-lg">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false)
                            setMode('edit')
                          }}
                          className="flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm text-foreground"
                        >
                          <Pencil size={16} strokeWidth={1.5} />
                          Edit recipe
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false)
                            setConfirmingDelete(true)
                          }}
                          className="flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm text-destructive"
                        >
                          <Trash2 size={16} strokeWidth={1.5} />
                          {isCoOwner ? 'Leave recipe' : 'Delete recipe'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Same plate as an opened recipe on Discover. Tap for the whole photo. */}
          <button
            type="button"
            onClick={() => setPhotoOpen(true)}
            aria-label="See the whole photo"
            className="relative -mx-6 block h-[67cqw] w-[100cqw] shrink-0"
          >
            <span
              ref={plateRef}
              data-light={plateIsLight || undefined}
              className={`absolute left-[-3.5cqw] top-[-40cqw] block aspect-square w-[107cqw] overflow-hidden bg-secondary shadow-[0_18px_40px_rgba(0,0,0,0.14)] ${recipe.plate_image ? 'rounded-full' : 'rounded-[2.5rem]'}`}
            >
              {recipe.image && <Image src={recipe.plate_image || recipe.image} alt={recipe.title} fill className="object-cover" />}
              <PlateShade show={!plateIsLight} />
            </span>
          </button>

          <div className="flex flex-col gap-9 pt-7 pb-14">
            <div>
              <h1 ref={titleRef} className={`font-serif font-light tracking-tight text-foreground text-balance ${recipe.title.length > 24 ? 'text-[2.1rem] leading-[1.06]' : 'text-[2.5rem] leading-[1.04]'}`}>{recipe.title}</h1>
              <div className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
                {(() => {
                  const who = (
                    <>
                      <span className="relative flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
                        {recipe.author.image ? (
                          <Image src={recipe.author.image} alt="" fill className="object-cover" />
                        ) : (
                          <span className="text-[10px] text-foreground">{recipe.author.name?.[0]?.toUpperCase()}</span>
                        )}
                      </span>
                      <span className={`truncate ${FACTS}`}>
                        <span className="text-foreground">
                          {recipe.author.name}
                          {otherCreditedNames.length > 0 && ` & ${joinNames(otherCreditedNames)}`}
                        </span>
                        <span className="ml-2">{recipe.time_minutes} min, {recipe.difficulty.toLowerCase()}</span>
                      </span>
                    </>
                  )
                  return isOwner ? (
                    <div className="flex min-h-11 min-w-0 items-center gap-2">{who}</div>
                  ) : (
                    <ProfileTriggerButton authorId={recipe.author.id} viewerId={viewerId} ariaLabel="View profile" className="flex min-h-11 min-w-0 items-center gap-2">
                      {who}
                    </ProfileTriggerButton>
                  )
                })()}
              </div>
            </div>

          {canViewFull ? (
            <ScalableRecipeIngredients
              key={recipe.id}
              recipeId={recipe.id}
              ingredients={recipe.ingredients}
              substitutions={substitutions}
              servings={recipe.servings}
              ownership={ownership}
              userId={viewerId}
              recipeTitle={recipe.title}
              onIngredientsChange={(
                ingredients,
                hasActive,
              ) => {
                setSubstitutedIngredients(ingredients)
                setHasActiveSubstitution(hasActive)
              }}
            />
          ) : (
            <LockedIngredientsSkeleton
              quiet
              count={recipe.ingredients.length}
              note={<span className={FACTS}>{ownership.filter(Boolean).length} of {ownership.length} at home</span>}
            />
          )}

          {canViewFull ? (
            <RecipeInstructionsList steps={recipe.steps} note={appliancesNeeded(recipe.appliances)} />
          ) : (
            <LockedInstructionsSkeleton
              quiet
              count={recipe.steps.length}
              note={<span className={`text-right ${FACTS}`}>{appliancesNeeded(recipe.appliances)}</span>}
            />
          )}

          <RecipeNutritionPreview
            nutrition={recipeNutrition}
            hasIngredients={recipe.ingredients.some(
              (ingredient) =>
                ingredient.name.trim(),
            )}
          />

          {(recipe.pairings ?? []).length > 0 && (
            <RecipePairingsList
              pairings={recipe.pairings ?? []}
              viewerId={viewerId}
              onOpenRecipe={setPairedRecipeId}
            />
          )}

          <RecipePhotoGallery images={(recipe.images ?? []).filter((image) => image !== recipe.image)} title={recipe.title} />

          {canViewFull && (
            <RecipeTips
              key={recipe.id}
              recipeId={recipe.id}
              userId={viewerId}
              reviews={reviews}
              authorNote={authorNote}
              isOwner={canEditRecipe}
              currentUserImage={currentUserImage}
              currentUserName={currentUserName}
              timesCooked={timesCooked}
              totalCooks={totalCooks}
            />
          )}
          </div>

          {actionError && <p className="mb-4 text-center text-xs text-destructive">{actionError}</p>}
          {!canViewFull && (
            <div className="pointer-events-none sticky bottom-0 z-20 -mx-6">
              <UnlockBar saved={isSaved} canSave={savesRemaining > 0} onSave={handleSave} canUnlock={unlocksRemaining > 0} onUnlock={handleUnlock} />
            </div>
          )}

          <FullPhoto
            open={photoOpen}
            onClose={() => setPhotoOpen(false)}
            image={recipe.image}
            title={recipe.title}
            caption={`${recipe.author.name}, ${recipe.time_minutes} min`}
          />
        </>
      )}

      <BottomSheet
        open={Boolean(pairedRecipeId)}
        onClose={() => setPairedRecipeId(null)}
        page
      >
        {pairedRecipeId && (
          <RecipeSheetContent
            recipeId={pairedRecipeId}
            viewerId={viewerId}
            onBack={() => setPairedRecipeId(null)}
          />
        )}
      </BottomSheet>

      <BottomSheet
        open={confirmingDelete}
        onClose={() => {
          setConfirmingDelete(false)
          setDeleteError(null)
        }}
        title={isCoOwner ? 'Leave this recipe?' : 'Delete this recipe?'}
        minHeightVh={0}
        // Higher than the usual nested-sheet 70 — this component can
        // itself be rendered inside another sheet already at 70 (e.g.
        // the club quick-look wrapper in club-view.tsx), so this needs
        // to clear that case too, not just the default 60.
        zIndexBase={80}
      >
        <div className="pb-2 text-center">
          <p className="text-sm text-muted-foreground">
            {isCoOwner
              ? "It stays with the original owner, just without your name on it."
              : "This can't be undone."}
          </p>

          {deleteError && <p className="mt-2 text-sm text-destructive">{deleteError}</p>}

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmingDelete(false)
                setDeleteError(null)
              }}
              disabled={deleting}
              className="flex-1 rounded-xl bg-secondary py-3 text-sm font-semibold text-secondary-foreground disabled:opacity-60"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-foreground py-3 text-sm font-semibold text-background disabled:opacity-60"
            >
              {deleting && <Loader2 size={14} className="animate-spin" />}
              {deleting ? (isCoOwner ? 'Leaving…' : 'Deleting…') : (isCoOwner ? 'Leave' : 'Delete')}
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  )
}
