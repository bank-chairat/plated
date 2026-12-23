// Deliberately rough, generic conversions — a cup of flour and a cup of
// water don't actually weigh the same, but real per-ingredient density
// data is a lot more work to source and maintain than this is worth for
// a first version. Good enough for an approximate estimate, not a label.
//
// 'piece' is the one exception that can't be generic at all (a "piece" of
// garlic and a "piece" of avocado aren't remotely comparable) — that's
// handled separately, per-ingredient, via gramsPerPiece in
// lib/ingredient-nutrition.ts.

export const RECIPE_UNITS = ['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'oz', 'lb', 'piece'] as const
export type RecipeUnit = (typeof RECIPE_UNITS)[number]

const GENERIC_GRAMS_PER_UNIT: Record<Exclude<RecipeUnit, 'piece'>, number> = {
  g: 1,
  kg: 1000,
  ml: 1, // assumes ~water density — rough on purpose, see note above
  l: 1000,
  tsp: 5,
  tbsp: 15,
  cup: 240,
  oz: 28.35,
  lb: 453.6,
}

/**
 * Converts a quantity + unit to grams for a specific ingredient. Returns
 * null if it can't be converted (e.g. 'piece' requested for an ingredient
 * with no known gramsPerPiece) — callers should treat that ingredient as
 * unknown rather than silently contributing 0.
 */
export function toGrams(quantity: number, unit: RecipeUnit, gramsPerPiece?: number): number | null {
  if (unit === 'piece') {
    return gramsPerPiece != null ? quantity * gramsPerPiece : null
  }
  return quantity * GENERIC_GRAMS_PER_UNIT[unit]
}
