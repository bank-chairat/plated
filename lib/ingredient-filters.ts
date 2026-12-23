type RecipeIngredient = {
  name: string
}

type IngredientMatchMode = 'all' | 'any'

type IngredientFilterOptions = {
  includedIngredients: string[]
  excludedIngredients: string[]
  matchMode: IngredientMatchMode
}

function normalizeIngredientName(name: string) {
  return name.trim().toLowerCase()
}

export function passesIngredientFilters(
  recipeIngredients: RecipeIngredient[] | null | undefined,
  {
    includedIngredients,
    excludedIngredients,
    matchMode,
  }: IngredientFilterOptions,
) {
  const recipeIngredientNames = new Set(
    (recipeIngredients ?? []).map((ingredient) =>
      normalizeIngredientName(ingredient.name),
    ),
  )

  const normalizedIncluded = includedIngredients.map(
    normalizeIngredientName,
  )

  const normalizedExcluded = excludedIngredients.map(
    normalizeIngredientName,
  )

  const includesSelected =
    normalizedIncluded.length === 0
      ? true
      : matchMode === 'all'
        ? normalizedIncluded.every((ingredient) =>
          recipeIngredientNames.has(ingredient),
        )
        : normalizedIncluded.some((ingredient) =>
          recipeIngredientNames.has(ingredient),
        )

  const containsExcluded = normalizedExcluded.some((ingredient) =>
    recipeIngredientNames.has(ingredient),
  )

  return includesSelected && !containsExcluded
}
