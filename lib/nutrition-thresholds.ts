// Thresholds for the Nutrition filters in the Discover Filters sheet.
// "Low sugar" and "High fiber" were removed from that sheet entirely
// rather than left in as cosmetic chips — we track calories/protein/
// carbs/fat per serving, but never collected sugar or fiber at all, so
// there was nothing to threshold them against and no honest way to make
// them real later without collecting new data first.
//
// Numbers are common-sense reference points (not tied to any official
// daily-value standard) — reasonable enough for a rough filter, not meant
// to be a clinical claim.

export const NUTRITION_THRESHOLDS = {
  highProtein: { minProteinG: 20 },
  lowFat: { maxFatG: 10 },
  lowCarb: { maxCarbsG: 20 },
} as const

export type ThresholdableNutritionFilter = keyof typeof NUTRITION_THRESHOLDS

export type RecipeNutritionFields = {
  protein_g_per_serving?: number | null
  fat_g_per_serving?: number | null
  carbs_g_per_serving?: number | null
}

/**
 * True if a recipe passes every active thresholdable nutrition filter.
 * A recipe with no nutrition data at all can't be confirmed to pass, so
 * it's excluded whenever any of these three filters is active — showing
 * an unknown as if it qualified would defeat the point of filtering.
 */
export function passesNutritionFilters(
  recipe: RecipeNutritionFields,
  active: Partial<Record<ThresholdableNutritionFilter, boolean>>,
): boolean {
  if (active.highProtein) {
    if (recipe.protein_g_per_serving == null) return false
    if (recipe.protein_g_per_serving < NUTRITION_THRESHOLDS.highProtein.minProteinG) return false
  }
  if (active.lowFat) {
    if (recipe.fat_g_per_serving == null) return false
    if (recipe.fat_g_per_serving > NUTRITION_THRESHOLDS.lowFat.maxFatG) return false
  }
  if (active.lowCarb) {
    if (recipe.carbs_g_per_serving == null) return false
    if (recipe.carbs_g_per_serving > NUTRITION_THRESHOLDS.lowCarb.maxCarbsG) return false
  }
  return true
}
