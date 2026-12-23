// Computes how well a recipe's ingredient list matches what a specific user
// already has in their pantry. This is intentionally lightweight text matching
// (not a food-ontology lookup), tolerant of descriptors like "fresh" or
// "chopped" and simple plurals, so "Garlic cloves" in a recipe matches
// "Garlic" or "Garlic cloves" in someone's pantry.

const DESCRIPTOR_WORDS = new Set([
  'fresh',
  'large',
  'small',
  'medium',
  'extra',
  'virgin',
  'ripe',
  'raw',
  'cooked',
  'boneless',
  'skinless',
  'shredded',
  'grated',
  'crushed',
  'softened',
  'melted',
  'chopped',
  'minced',
  'diced',
  'sliced',
  'peeled',
  'whole',
  'ground',
  'unsalted',
  'salted',
  'of',
])

function singularize(word: string): string {
  if (word.endsWith('ies') && word.length > 4) {
    return `${word.slice(0, -3)}y`
  }

  if (word.endsWith('oes') && word.length > 4) {
    return word.slice(0, -2)
  }

  if (
    word.endsWith('s') &&
    !word.endsWith('ss') &&
    word.length > 3
  ) {
    return word.slice(0, -1)
  }

  return word
}

export function normalizeIngredientName(
  name: string,
): string {
  return name
    .toLowerCase()
    .replace(/[(),]/g, ' ')
    .split(/\s+/)
    .filter(
      (word) =>
        word && !DESCRIPTOR_WORDS.has(word),
    )
    .map(singularize)
    .join(' ')
    .trim()
}

function isOwned(
  ingredientName: string,
  normalizedPantryNames: string[],
): boolean {
  const ingredient =
    normalizeIngredientName(ingredientName)

  if (!ingredient) {
    return false
  }

  return normalizedPantryNames.some(
    (pantryName) => pantryName === ingredient,
  )
}

export type MatchableIngredient = {
  name: string
}

export type MatchablePantryItem = {
  name: string
}

/** Percentage (0-100) of the recipe's ingredients the user already has. */
export function computeMatchPercent(
  ingredients: MatchableIngredient[],
  pantryItems: MatchablePantryItem[],
): number {
  if (!ingredients || ingredients.length === 0) {
    return 0
  }

  const pantryNames = pantryItems
    .map((pantryItem) =>
      normalizeIngredientName(pantryItem.name),
    )
    .filter(Boolean)

  const ownedCount = ingredients.filter(
    (ingredient) =>
      isOwned(ingredient.name, pantryNames),
  ).length

  return Math.round(
    (ownedCount / ingredients.length) * 100,
  )
}

/** Per-ingredient owned/missing flags, in the same order as the input list. */
export function getIngredientOwnership(
  ingredients: MatchableIngredient[],
  pantryItems: MatchablePantryItem[],
): boolean[] {
  const pantryNames = pantryItems
    .map((pantryItem) =>
      normalizeIngredientName(pantryItem.name),
    )
    .filter(Boolean)

  return ingredients.map((ingredient) =>
    isOwned(ingredient.name, pantryNames),
  )
}
