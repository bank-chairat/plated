// Hard-exclude matching for the Discover filter sheet's "Dietary &
// allergens" category, checked against the tag strings
// create-recipe-form.tsx's DIETARY_TAG_OPTIONS already writes onto
// recipe.tags (e.g. 'vegetarian', 'gluten-free'). Unlike the soft-ranked
// filters in lib/recipe-ranking.ts, these are safety/preference
// restrictions, not "nice to have" — a recipe that was never tagged
// nut-free doesn't get shown as if it were, it gets excluded outright.
// Same reasoning lib/nutrition-thresholds.ts already applies to its own
// three filters.

import type { DietaryPreferences } from '@/app/actions/dietary'

export type AllergenFilters = {
  shellfish: boolean
  soy: boolean
  egg: boolean
  peanut: boolean
}

// Maps each toggle to the exact tag string create-recipe-form.tsx writes
// for it — see DIETARY_TAG_OPTIONS there.
const DIETARY_TAG_MAP: Record<'vegetarian' | 'vegan' | 'glutenFree' | 'dairyFree' | 'nutFree', string> = {
  vegetarian: 'vegetarian',
  vegan: 'vegan',
  glutenFree: 'gluten-free',
  dairyFree: 'dairy-free',
  nutFree: 'nut-free',
}

const ALLERGEN_TAG_MAP: Record<keyof AllergenFilters, string> = {
  shellfish: 'shellfish-free',
  soy: 'soy-free',
  egg: 'egg-free',
  peanut: 'peanut-free',
}

export type RecipeTagFields = {
  tags: string[]
}

/**
 * True if a recipe satisfies every active dietary/allergen restriction.
 * A recipe whose author never opened the Dietary & allergens sheet while
 * creating it has no relevant tags at all, so it fails every active
 * restriction here rather than being assumed safe.
 */
export function passesDietaryFilters(
  recipe: RecipeTagFields,
  dietary: DietaryPreferences | null,
  allergens: AllergenFilters,
): boolean {
  const tags = recipe.tags ?? []

  if (dietary) {
    for (const key of Object.keys(DIETARY_TAG_MAP) as (keyof typeof DIETARY_TAG_MAP)[]) {
      if (dietary[key] && !tags.includes(DIETARY_TAG_MAP[key])) return false
    }
  }

  for (const key of Object.keys(ALLERGEN_TAG_MAP) as (keyof AllergenFilters)[]) {
    if (allergens[key] && !tags.includes(ALLERGEN_TAG_MAP[key])) return false
  }

  return true
}
