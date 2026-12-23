import { INGREDIENT_NUTRITION } from './ingredient-nutrition'
import { toGrams, type RecipeUnit } from './unit-conversion'

export type NutritionIngredient = { name: string; quantity: number; unit: RecipeUnit }

export type RecipeNutrition = {
  caloriesPerServing: number
  proteinGPerServing: number
  carbsGPerServing: number
  fatGPerServing: number
  /** Ingredient names that couldn't be counted — not in the catalog's
   * nutrition table, or used 'piece' without a known gramsPerPiece. The
   * total is still computed from everything that *did* match, so it's an
   * undercount rather than a hard failure — but callers may want to know
   * it happened (e.g. to caveat the number in the UI later). */
  skippedIngredients: string[]
}

/**
 * Sums nutrition across every ingredient, then divides by servings.
 * Returns null if servings <= 0 (nothing meaningful to divide by) or if
 * every single ingredient was unmatched/unconvertible.
 */
export function computeRecipeNutrition(
  ingredients: NutritionIngredient[],
  servings: number,
): RecipeNutrition | null {
  if (!servings || servings <= 0) return null

  let totalCalories = 0
  let totalProtein = 0
  let totalCarbs = 0
  let totalFat = 0
  const skippedIngredients: string[] = []
  let matchedAny = false

  for (const ingredient of ingredients) {
    const nutrition = INGREDIENT_NUTRITION[ingredient.name]
    if (!nutrition) {
      skippedIngredients.push(ingredient.name)
      continue
    }

    const grams = toGrams(ingredient.quantity, ingredient.unit, nutrition.gramsPerPiece)
    // grams === 0 means an amount was never actually set (quantity
    // defaults to 0 when empty) — that shouldn't count as "this
    // ingredient contributed real data," or a recipe with zero amounts
    // set anywhere would still report a fully-computed (all-zero) total.
    if (grams == null || grams <= 0) {
      skippedIngredients.push(ingredient.name)
      continue
    }

    matchedAny = true
    const factor = grams / 100
    totalCalories += nutrition.caloriesPer100g * factor
    totalProtein += nutrition.proteinGPer100g * factor
    totalCarbs += nutrition.carbsGPer100g * factor
    totalFat += nutrition.fatGPer100g * factor
  }

  if (!matchedAny) return null

  return {
    caloriesPerServing: Math.round(totalCalories / servings),
    proteinGPerServing: Math.round((totalProtein / servings) * 10) / 10,
    carbsGPerServing: Math.round((totalCarbs / servings) * 10) / 10,
    fatGPerServing: Math.round((totalFat / servings) * 10) / 10,
    skippedIngredients,
  }
}
