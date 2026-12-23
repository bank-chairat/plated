import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/server'
import { computeMatchPercent, getIngredientOwnership } from '@/lib/match'
import { getRefreshedProfile } from '@/lib/tokens-server'
import { computeDailyLimit, hoursUntilReset } from '@/lib/tokens'
import { computeRecipeNutrition } from '@/lib/recipe-nutrition'
import { joinNames } from '@/lib/collab'
import type { RecipeUnit } from '@/lib/unit-conversion'
import { loadRecipeSubstitutions } from '@/lib/recipe-substitutions'
import UnlockRecipeButton from '@/components/unlock-recipe-button'
// import RecipeIngredientsList from '@/components/recipe-ingredients-list'
import ScalableRecipeIngredients from '@/components/scalable-recipe-ingredients'
import RecipeNutritionPreview from '@/components/recipe-form/recipe-nutrition-preview'
import RecipePhotoGallery from '@/components/recipe-photo-gallery'
import RecipeInstructionsList from '@/components/recipe-instructions-list'
import { LockedIngredientsSkeleton, LockedInstructionsSkeleton } from '@/components/recipe-locked-skeleton'
import RecipeBadgesRow from '@/components/recipe-badges-row'
import RecipeImageReviewTags from '@/components/recipe-image-review-tags'
import ProfileTriggerButton from '@/components/profile-trigger-button'
import BackButton from '@/components/back-button'
import { Lock } from 'lucide-react'

type Props = { params: Promise<{ recipeId: string }> }

export default async function RecipePage({ params }: Props) {
  const { recipeId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const [{ data: recipeRow }, { data: pantryItems }, profile, { data: unlockRow }, { data: groceryRows }, { data: reviewRows }, { data: coOwnerRows }] = await Promise.all([
    supabase.from('recipes').select('*').eq('id', recipeId).single(),
    supabase.from('pantry_items').select('name').eq('user_id', user.id),
    getRefreshedProfile(supabase, user.id),
    supabase.from('unlocked_recipes').select('recipe_id').eq('user_id', user.id).eq('recipe_id', recipeId).maybeSingle(),
    supabase.from('grocery_list').select('name').eq('user_id', user.id),
    supabase.from('reviews').select('*').eq('recipe_id', recipeId),
    // recipe_co_owners has two FKs to profiles (user_id, invited_by), so
    // the embed needs the explicit constraint name below — otherwise
    // PostgREST can't disambiguate and the embed silently comes back
    // empty, which was locking the recipe for its own co-owners.
    supabase.from('recipe_co_owners').select('user_id, profiles!recipe_co_owners_user_id_fkey(id, name, image)').eq('recipe_id', recipeId).eq('status', 'accepted'),
  ])

  // Both of these only depend on data from the batch above (recipeRow's
  // author id, and reviewRows' reviewer ids) — not on each other — so
  // they can run together instead of as two separate sequential
  // round-trips like before.
  const allReviews = reviewRows ?? []
  const reviewerIds = [...new Set(allReviews.map((r) => r.user_id))]
  const [{ data: authorProfile }, { data: reviewerProfiles }] = await Promise.all([
    recipeRow
      ? supabase.from('profiles').select('id, name, handle, level, image').eq('id', recipeRow.user_id).single()
      : Promise.resolve({ data: null }),
    reviewerIds.length
      ? supabase.from('profiles').select('id, name, image').in('id', reviewerIds)
      : Promise.resolve({ data: [] }),
  ])

  type CoOwnerProfile = { id: string; name: string; image: string | null }
  const acceptedCoOwners: CoOwnerProfile[] = (coOwnerRows ?? [])
    .map((row) => row.profiles as CoOwnerProfile | CoOwnerProfile[] | null)
    .flatMap((p) => (Array.isArray(p) ? p : p ? [p] : []))

  const recipe = recipeRow
    ? {
      ...recipeRow,
      author: authorProfile ?? { id: recipeRow.user_id, name: 'Unknown', handle: null, level: '', image: null },
      coOwners: acceptedCoOwners,
    }
    : null

  if (!recipe) {
    return (
      <div className="flex-1 flex items-center justify-center px-4 py-16 text-center">
        <div>
          <p className="font-semibold text-foreground">Recipe not found</p>
          <Link href="/discover" className="text-sm text-primary underline mt-2 block">
            Back to Discover
          </Link>
        </div>
      </div>
    )
  }

  const isOwner = recipe.user_id === user.id
  const isCoOwner = recipe.coOwners.some((c: CoOwnerProfile) => c.id === user.id)
  const isUnlocked = Boolean(unlockRow)
  const isPremium = Boolean(profile?.is_premium)
  // Locked by default even for premium accounts now — see the matching
  // note in recipe-swipe-deck.tsx. Owning it, co-owning it (once
  // accepted), or having individually unlocked it still grants access;
  // premium alone no longer does.
  const canViewFull = isOwner || isCoOwner || isUnlocked
  // Everyone besides the recipe's original author, credited by name —
  // "You" in place of the viewer's own name when they're one of the
  // co-owners. Empty for a solo recipe.
  const otherCreditedNames = recipe.coOwners.map((c: CoOwnerProfile) => (c.id === user.id ? 'You' : c.name))
  const unlocksLimit = computeDailyLimit(
    { used: profile?.daily_unlocks_used ?? 0, resetAt: profile?.unlocks_reset_at ?? null },
    'unlock',
    isPremium,
  )

  const reviewerProfileMap = Object.fromEntries((reviewerProfiles ?? []).map((p) => [p.id, p]))
  const currentUserImage = reviewerProfileMap[user.id]?.image ?? profile?.image ?? null

  const withNames = allReviews.map((r) => ({
    ...r,
    reviewerName: r.user_id === user.id ? 'You' : (reviewerProfileMap[r.user_id]?.name ?? 'Unknown'),
    reviewerImage: r.user_id === user.id ? currentUserImage : (reviewerProfileMap[r.user_id]?.image ?? null),
  }))
  const authorNote = withNames.find((r) => r.is_author_note) ?? null
  const starReviews = withNames.filter((r) => !r.is_author_note)
  const myReview = starReviews.find((r) => r.user_id === user.id && r.rating != null) ?? null

  const ingredients: {
    id?: string
    name: string
    amount?: string
    quantity?: number
    unit?: string
  }[] = recipe.ingredients ?? []

  const substitutions = canViewFull
    ? await loadRecipeSubstitutions(supabase, recipe.id)
    : []
  const steps: string[] = recipe.steps ?? []
  const matchPercent = computeMatchPercent(ingredients, pantryItems ?? [])
  const ownership = getIngredientOwnership(ingredients, pantryItems ?? [])

  // Same fallback pattern as the recipe sheet: prefer the nutrition
  // saved at recipe-save time, but recompute from the ingredient list
  // if it's missing (e.g. recipes saved before this field existed).
  const recalculatedNutrition = computeRecipeNutrition(
    (recipe.ingredients ?? [])
      .filter((ingredient: { name: string }) => ingredient.name?.trim())
      .map((ingredient: { name: string; quantity?: number; unit?: string }) => ({
        name: ingredient.name.trim(),
        quantity: Number(ingredient.quantity) || 0,
        unit: (ingredient.unit ?? 'piece') as RecipeUnit,
      })),
    recipe.servings ?? 1,
  )

  const hasSavedNutrition =
    recipe.calories_per_serving != null &&
    recipe.protein_g_per_serving != null &&
    recipe.carbs_g_per_serving != null &&
    recipe.fat_g_per_serving != null

  const recipeNutrition = hasSavedNutrition
    ? {
      caloriesPerServing: recipe.calories_per_serving ?? 0,
      proteinGPerServing: recipe.protein_g_per_serving ?? 0,
      carbsGPerServing: recipe.carbs_g_per_serving ?? 0,
      fatGPerServing: recipe.fat_g_per_serving ?? 0,
      skippedIngredients: recalculatedNutrition?.skippedIngredients ?? [],
    }
    : recalculatedNutrition

  return (
    <div className="flex flex-col min-h-full">
      <div className="relative aspect-[4/3] shrink-0 bg-muted">
        {recipe.image && (
          <Image src={recipe.image} alt={recipe.title} fill className="object-cover" priority />
        )}
        {canViewFull && (
          <RecipeImageReviewTags
            recipeId={recipe.id}
            userId={user.id}
            reviews={starReviews}
            myReview={myReview}
            authorNote={authorNote}
            isOwner={isOwner}
            currentUserImage={currentUserImage}
          />
        )}
        {canViewFull && (
          <div className="absolute top-4 left-4 size-11">
            <svg width={44} height={44} className="-rotate-90">
              <circle cx={22} cy={22} r={18} fill="rgba(0,0,0,0.35)" stroke="rgba(255,255,255,0.25)" strokeWidth={4} />
              <circle
                cx={22}
                cy={22}
                r={18}
                fill="none"
                stroke={`hsl(${Math.round((matchPercent / 100) * 120)}, 75%, 45%)`}
                strokeWidth={4}
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 18}
                strokeDashoffset={2 * Math.PI * 18 * (1 - matchPercent / 100)}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white">{matchPercent}%</span>
          </div>
        )}
        <BackButton className="absolute top-4 right-4 flex items-center justify-center size-9 rounded-full bg-card/90 backdrop-blur text-foreground" />
      </div>

      <div className="flex-1 bg-background px-4 pt-5 pb-8 flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground text-balance">{recipe.title}</h1>
            {isOwner ? (
              <Link href={`/profile/${recipe.author.id}`} className="flex items-center gap-2 mt-2.5">
                <div className="relative size-7 rounded-full overflow-hidden bg-secondary shrink-0 flex items-center justify-center">
                  {recipe.author.image ? (
                    <Image src={recipe.author.image} alt={recipe.author.name} fill className="object-cover" />
                  ) : (
                    <span className="text-xs font-bold text-primary">
                      {recipe.author.name?.[0]?.toUpperCase()}
                    </span>
                  )}
                </div>
                <span className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{recipe.author.name}</span>
                  {otherCreditedNames.length > 0 && (
                    <>
                      {' & '}
                      <span className="font-medium text-foreground">{joinNames(otherCreditedNames)}</span>
                    </>
                  )}
                  {' · '}{recipe.author.level}
                </span>
              </Link>
            ) : (
              <ProfileTriggerButton
                authorId={recipe.author.id}
                viewerId={user.id}
                ariaLabel="View profile"
                className="flex items-center gap-2 mt-2.5"
              >
                <div className="relative size-7 rounded-full overflow-hidden bg-secondary shrink-0 flex items-center justify-center">
                  {recipe.author.image ? (
                    <Image src={recipe.author.image} alt={recipe.author.name} fill className="object-cover" />
                  ) : (
                    <span className="text-xs font-bold text-primary">
                      {recipe.author.name?.[0]?.toUpperCase()}
                    </span>
                  )}
                </div>
                <span className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{recipe.author.name}</span>
                  {otherCreditedNames.length > 0 && (
                    <>
                      {' & '}
                      <span className="font-medium text-foreground">{joinNames(otherCreditedNames)}</span>
                    </>
                  )}
                  {' · '}{recipe.author.level}
                </span>
              </ProfileTriggerButton>
            )}
          </div>

          <RecipeBadgesRow timeMinutes={recipe.time_minutes} difficulty={recipe.difficulty} appliances={recipe.appliances ?? []} />
        </div>

        {canViewFull ? (
          <ScalableRecipeIngredients
            recipeId={recipe.id}
            ingredients={ingredients}
            substitutions={substitutions}
            servings={recipe.servings}
            ownership={ownership}
            userId={user.id}
            recipeTitle={recipe.title}
          // existingGroceryNames={(groceryRows ?? []).map(
          //   (g) => g.name,
          // )}
          />
        ) : (
          <LockedIngredientsSkeleton count={ingredients.length} />
        )}

        {canViewFull && (
          <RecipeNutritionPreview
            nutrition={recipeNutrition}
            hasIngredients={ingredients.some((ingredient) => ingredient.name?.trim())}
          />
        )}

        {(recipe.images ?? []).length > 0 && (
          <RecipePhotoGallery images={recipe.images} title={recipe.title} />
        )}

        {canViewFull ? (
          <RecipeInstructionsList steps={steps} />
        ) : (
          <LockedInstructionsSkeleton count={steps.length} />
        )}

        {!canViewFull && (
          <div className="flex flex-col items-center text-center gap-3 rounded-2xl border border-dashed border-border py-10 px-4">
            <div className="size-12 rounded-full bg-accent flex items-center justify-center">
              <Lock size={22} className="text-primary" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Ingredients & steps are locked</p>
              <p className="text-sm text-muted-foreground mt-1 max-w-[32ch]">
                {unlocksLimit.remaining > 0
                  ? 'Unlock this recipe to see the full ingredient list and instructions.'
                  : "You're out of unlocks for now. They reset daily, or upgrade for a lot more."}
              </p>
            </div>
            {unlocksLimit.remaining > 0 ? (
              <UnlockRecipeButton recipeId={recipe.id} userId={user.id} isPremium={isPremium} />
            ) : (
              <>
                <NextResetNote resetAt={unlocksLimit.resetAt} />
                {!isPremium && (
                  <Link
                    href={`/profile/${user.id}`}
                    className="text-xs font-semibold text-primary underline underline-offset-2"
                  >
                    Upgrade to Premium for 50 unlocks a day
                  </Link>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function NextResetNote({ resetAt }: { resetAt: string | null }) {
  if (!resetAt) return null
  const hours = hoursUntilReset(resetAt)
  if (hours <= 0) return null
  return (
    <p className="text-xs text-muted-foreground">
      More unlocks in about {hours < 1 ? 'less than an hour' : `${hours} hour${hours === 1 ? '' : 's'}`}
    </p>
  )
}
