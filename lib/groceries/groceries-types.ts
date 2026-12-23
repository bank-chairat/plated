import type { RecipeUnit } from '@/lib/unit-conversion'

export type GroceryItem = {
  id: string
  name: string
  category: string
  checked: boolean
  from_recipe: string | null
  quantity: number | null
  unit: RecipeUnit | null
}

export type PantryItem = {
  id: string
  name: string
  category: string
  expires_in_days: number | null
  quantity: number | null
  unit: RecipeUnit | null
}

export type RecipeIngredient = {
  name: string
  amount?: string
  quantity?: number
  unit?: RecipeUnit
}

export type PlannedRecipeData = {
  id: string
  title: string
  image?: string | null
  plate_image?: string | null
  servings: number | null
  ingredients: RecipeIngredient[]
}

export type PlannedRecipe = {
  id: string
  recipe_id: string
  selected_servings: number
  selected_ingredients?: RecipeIngredient[] | null
  substitution_selections?: Record<string, string> | null
  recipe: PlannedRecipeData
}

export type UnitDimension =
  | 'weight'
  | 'volume'
  | 'count'

export type PlannedIngredientContribution = {
  mealPlanRecipeId: string
  recipeId: string
  recipeTitle: string
  selectedServings: number
  quantityBase: number
  dimension: UnitDimension
}

export type PlannedShoppingItem = {
  key: string
  name: string
  category: string
  dimension: UnitDimension
  requiredBase: number
  pantryBase: number
  toBuyBase: number
  displayUnit: RecipeUnit
  contributions: PlannedIngredientContribution[]
}

/** Crossed out, but still shown until you leave the page, so a wrong tap can be undone. */
export type BoughtItem = {
  recipeId: string | null
  /** Made up on the spot, so it shows before the save is done. */
  pantryId: string
  /** The real one, once saved. */
  savedId?: string
  name: string
  amount: string
  /** Set for things added by hand, to put them back. */
  grocery?: GroceryItem
}

/** A dish that uses something from home. */
export type DishForItem = Pick<PlannedRecipeData, 'id' | 'title' | 'image' | 'plate_image' | 'ingredients'>

export type DeleteTarget =
  | {
    type: 'recipe'
    item: PlannedRecipe
  }
  | {
    type: 'grocery'
    item: GroceryItem
  }
  | {
    type: 'pantry'
    item: PantryItem
  }
  | null
