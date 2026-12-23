// Soft ranking for the Discover filter sheet's non-safety filters —
// unlike lib/dietary-tags.ts and lib/nutrition-thresholds.ts (which
// exclude recipes outright), everything here only ever reorders the
// deck. A recipe matching fewer of the active filters just sinks lower,
// it's never removed, per the "find the best match, then the next-best,
// and so on" brief this was built against.
//
// The cascade, in priority order:
//   1. How many of the active filters below a recipe actually satisfies
//      (more matches sorts higher).
//   2. Ingredient match percent (also the primary sort when no filters
//      are active at all).
//   3. Average rating, computed live from each recipe's own reviews —
//      there's no precomputed rating field to read.
//   4. Whatever order the recipes arrived in (stable) — the honest
//      fallback once there's genuinely no more signal to rank by.
// Because it's a single comparator falling through tier by tier, that
// whole cascade — including both of the "if nothing else, fall back to
// X" cases — happens for free any time everyone ties on the tier above.

export type CookingTimeBucket = 'Any' | 'Under 30 min' | '30–60 min' | '60+ min'
export type DifficultyBucket = 'Any' | 'Easy' | 'Medium' | 'Hard'
export type SpiceLevelBucket = 'Any' | 'Mild' | 'Medium' | 'Hot'
export type OwnedPercentBucket = 'Any' | '50%+' | '75%+' | '100%'

export type ToggleMap = Record<string, boolean>

export type SoftFilters = {
  cookingTime: CookingTimeBucket
  difficulty: DifficultyBucket
  spiceLevel: SpiceLevelBucket
  /** 0 means "Any" (inactive) — matches the swipe deck's own minRating state. */
  minRating: number
  ownedPercent: OwnedPercentBucket
  /** Keyed by the same option keys as the filter sheet's cuisine chips
   * (italian/mexican/...), true = selected. Matching a recipe against
   * multiple selected cuisines is OR — "any of these is fine." */
  cuisine: ToggleMap
  mealType: ToggleMap
  appliances: ToggleMap
}

export type RankableRecipe = {
  time_minutes: number
  difficulty: string
  appliances: string[]
  tags: string[]
  match_percent: number
  spice_level?: string | null
  reviews: { rating: number | null }[]
}

function countActive(toggles: ToggleMap): number {
  return Object.values(toggles).filter(Boolean).length
}

function anySelectedTagMatches(toggles: ToggleMap, tags: string[]): boolean {
  return Object.entries(toggles).some(([key, active]) => active && tags.includes(key))
}

function matchesCookingTime(bucket: CookingTimeBucket, minutes: number): boolean {
  switch (bucket) {
    case 'Under 30 min':
      return minutes < 30
    case '30–60 min':
      return minutes >= 30 && minutes <= 60
    case '60+ min':
      return minutes > 60
    default:
      return true
  }
}

function matchesOwnedPercent(bucket: OwnedPercentBucket, percent: number): boolean {
  switch (bucket) {
    case '50%+':
      return percent >= 50
    case '75%+':
      return percent >= 75
    case '100%':
      return percent >= 100
    default:
      return true
  }
}

// The appliance filter's option keys don't all match
// lib/appliance-catalog.ts's canonical names 1:1 (e.g. the filter says
// "Stove", the catalog says "Stovetop") — this bridges that gap. Values
// are matched case-insensitively against recipe.appliances.
const APPLIANCE_KEY_ALIASES: Record<string, string[]> = {
  oven: ['oven', 'toaster oven'],
  stove: ['stove', 'stovetop', 'skillet', 'saucepan', 'wok', 'stockpot', 'dutch oven'],
  airFryer: ['air fryer'],
  instantPot: ['instant pot'],
  // No-cook isn't an appliance you own — it means the recipe doesn't
  // need one at all, so it matches on an *empty* appliances list rather
  // than a name lookup.
  noCook: [],
}

function matchesAppliances(toggles: ToggleMap, appliances: string[]): boolean {
  const lower = appliances.map((a) => a.toLowerCase())
  return Object.entries(toggles).some(([key, active]) => {
    if (!active) return false
    if (key === 'noCook') return appliances.length === 0
    const aliases = APPLIANCE_KEY_ALIASES[key] ?? [key.toLowerCase()]
    return aliases.some((alias) => lower.includes(alias))
  })
}

function computeAverageRating(reviews: { rating: number | null }[]): number | null {
  const ratings = reviews.map((r) => r.rating).filter((r): r is number => r != null)
  if (ratings.length === 0) return null
  return ratings.reduce((sum, r) => sum + r, 0) / ratings.length
}

/** How many of the active filters this recipe actually satisfies. */
export function scoreRecipe(recipe: RankableRecipe, filters: SoftFilters): number {
  let score = 0

  if (filters.cookingTime !== 'Any') {
    if (matchesCookingTime(filters.cookingTime, recipe.time_minutes)) score++
  }
  if (filters.difficulty !== 'Any') {
    if (recipe.difficulty === filters.difficulty) score++
  }
  if (filters.spiceLevel !== 'Any') {
    if (recipe.spice_level === filters.spiceLevel) score++
  }
  if (filters.minRating > 0) {
    const avg = computeAverageRating(recipe.reviews)
    if (avg != null && avg >= filters.minRating) score++
  }
  if (filters.ownedPercent !== 'Any') {
    if (matchesOwnedPercent(filters.ownedPercent, recipe.match_percent)) score++
  }
  if (countActive(filters.cuisine) > 0) {
    if (anySelectedTagMatches(filters.cuisine, recipe.tags)) score++
  }
  if (countActive(filters.mealType) > 0) {
    if (anySelectedTagMatches(filters.mealType, recipe.tags)) score++
  }
  if (countActive(filters.appliances) > 0) {
    if (matchesAppliances(filters.appliances, recipe.appliances)) score++
  }

  return score
}

/**
 * Reorders (never removes) recipes by the cascade described above.
 * Stable with respect to the input order for anything that ties all the
 * way down — see the module comment.
 */
export function rankRecipes<T extends RankableRecipe>(recipes: T[], filters: SoftFilters): T[] {
  return recipes
    .map((recipe, index) => ({
      recipe,
      index,
      filterScore: scoreRecipe(recipe, filters),
      avgRating: computeAverageRating(recipe.reviews),
    }))
    .sort((a, b) => {
      if (b.filterScore !== a.filterScore) return b.filterScore - a.filterScore
      if (b.recipe.match_percent !== a.recipe.match_percent) {
        return b.recipe.match_percent - a.recipe.match_percent
      }
      const aRating = a.avgRating ?? -1
      const bRating = b.avgRating ?? -1
      if (bRating !== aRating) return bRating - aRating
      return a.index - b.index
    })
    .map((entry) => entry.recipe)
}
