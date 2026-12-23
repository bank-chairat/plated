import type { RecipeIngredientSubstitution } from '@/components/recipe-ingredients-list'

export async function loadRecipeSubstitutions(
  supabase: any,
  recipeId: string,
): Promise<RecipeIngredientSubstitution[]> {
  const {
    data: substitutionRows,
    error: substitutionError,
  } = await supabase
    .from('recipe_ingredient_substitutions')
    .select('id, ingredient_id, sort_order')
    .eq('recipe_id', recipeId)
    .order('sort_order', { ascending: true })

  if (substitutionError) {
    console.error(
      'Failed to load recipe substitutions:',
      substitutionError,
    )
    return []
  }

  const substitutionIds = (substitutionRows ?? []).map(
    (row: { id: string }) => row.id,
  )

  if (substitutionIds.length === 0) {
    return []
  }

  const {
    data: itemRows,
    error: itemError,
  } = await supabase
    .from('recipe_ingredient_substitution_items')
    .select(
      'id, substitution_id, ingredient_name, quantity, unit, sort_order',
    )
    .in('substitution_id', substitutionIds)
    .order('sort_order', { ascending: true })

  if (itemError) {
    console.error(
      'Failed to load substitution items:',
      itemError,
    )
    return []
  }

  return (substitutionRows ?? []).map(
    (row: {
      id: string
      ingredient_id: string
    }) => ({
      id: row.id,
      ingredientId: row.ingredient_id,
      items: (itemRows ?? [])
        .filter(
          (item: { substitution_id: string }) =>
            item.substitution_id === row.id,
        )
        .map(
          (item: {
            id: string
            ingredient_name: string
            quantity: number | string | null
            unit: string | null
          }) => ({
            id: item.id,
            name: item.ingredient_name,
            quantity:
              item.quantity == null
                ? undefined
                : Number(item.quantity),
            unit: item.unit ?? undefined,
          }),
        ),
    }),
  )
}
