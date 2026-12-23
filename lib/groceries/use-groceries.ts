'use client'

import { useEffect, useMemo, useState } from 'react'

import { createClient } from '@/lib/supabase/client'
import { normalizeIngredientName } from '@/lib/match'

import type {
  DishForItem,
  GroceryItem,
  PantryItem,
  PlannedIngredientContribution,
  PlannedRecipe,
  PlannedShoppingItem,
} from './groceries-types'
import {
  MIN_SERVINGS,
  getIngredientCategory,
  getIngredientQuantity,
  getIngredientUnit,
  normalizeJoinedRecipe,
  toBaseAmount,
} from './groceries-utils'

export type GroceryTab = 'grocery' | 'pantry'

export function useGroceries() {
  const [tab, setTab] =
    useState<GroceryTab>('grocery')

  const [groceryList, setGroceryList] =
    useState<GroceryItem[]>([])

  const [pantry, setPantry] =
    useState<PantryItem[]>([])

  const [mealPlan, setMealPlan] =
    useState<PlannedRecipe[]>([])

  const [savedDishes, setSavedDishes] =
    useState<DishForItem[]>([])

  const [userId, setUserId] =
    useState<string | null>(null)

  const [loading, setLoading] = useState(true)

  const [loadError, setLoadError] =
    useState<string | null>(null)

  const [actionError, setActionError] =
    useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      const supabase = createClient()

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (cancelled) {
        return
      }

      if (!user) {
        setLoading(false)
        return
      }

      setUserId(user.id)

      const [
        groceryResult,
        pantryResult,
        mealPlanResult,
        savedResult,
      ] = await Promise.all([
        supabase
          .from('grocery_list')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at'),

        supabase
          .from('pantry_items')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at'),

        supabase
          .from('meal_plan_recipes')
          .select(`
            id,
            recipe_id,
            selected_servings,
            selected_ingredients,
            substitution_selections,
            recipe:recipes (*)
          `)
          .eq('user_id', user.id)
          .order('created_at'),

        supabase
          .from('saved_recipes')
          .select('recipe:recipes (*)')
          .eq('user_id', user.id),
      ])

      if (cancelled) {
        return
      }

      const firstError =
        groceryResult.error ??
        pantryResult.error ??
        mealPlanResult.error

      if (firstError) {
        console.error(
          'Failed to load groceries:',
          firstError,
        )

        setLoadError(firstError.message)
      }

      setGroceryList(
        (groceryResult.data ?? []) as GroceryItem[],
      )

      setPantry(
        (pantryResult.data ?? []) as PantryItem[],
      )

      const plannedRows = (
        mealPlanResult.data ?? []
      ).flatMap((row) => {
        const recipe = normalizeJoinedRecipe(
          row.recipe,
        )

        if (!recipe) {
          return []
        }

        const selectedIngredients =
          Array.isArray(row.selected_ingredients)
            ? row.selected_ingredients
            : null

        return [
          {
            id: row.id,
            recipe_id: row.recipe_id,
            selected_servings: Math.max(
              MIN_SERVINGS,
              Number(row.selected_servings) || 1,
            ),
            selected_ingredients: selectedIngredients,
            substitution_selections:
              row.substitution_selections &&
                typeof row.substitution_selections === 'object' &&
                !Array.isArray(row.substitution_selections)
                ? (row.substitution_selections as Record<string, string>)
                : null,
            recipe: {
              ...recipe,
              ingredients:
                selectedIngredients ?? recipe.ingredients,
            },
          } satisfies PlannedRecipe,
        ]
      })

      setMealPlan(plannedRows)
      setSavedDishes((savedResult.data ?? []).flatMap((row) => normalizeJoinedRecipe(row.recipe) ?? []))
      setLoading(false)
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [])

  // Soonest to go bad on top, then whatever keeps.
  const pantrySorted = useMemo(
    () => [...pantry].sort((a, b) => (a.expires_in_days ?? Infinity) - (b.expires_in_days ?? Infinity) || a.name.localeCompare(b.name)),
    [pantry],
  )

  const useFirst = pantrySorted[0]?.expires_in_days != null && pantrySorted[0].expires_in_days <= 3 ? pantrySorted[0] : null

  // A dish that uses it: one that's planned if possible, otherwise one that's saved.
  const useFirstDish = useMemo(() => {
    if (!useFirst) return null
    const name = normalizeIngredientName(useFirst.name)
    return [...mealPlan.map((planned) => planned.recipe), ...savedDishes].find((dish) =>
      dish.ingredients.some((ingredient) => normalizeIngredientName(ingredient.name) === name),
    ) ?? null
  }, [useFirst, mealPlan, savedDishes])

  const plannedShoppingItems = useMemo(() => {
    const requiredMap = new Map<
      string,
      {
        name: string
        category: string
        dimension:
        PlannedShoppingItem['dimension']
        requiredBase: number
        displayUnit:
        PlannedShoppingItem['displayUnit']
        contributions:
        PlannedIngredientContribution[]
      }
    >()

    for (const plannedRecipe of mealPlan) {
      const originalServings =
        plannedRecipe.recipe.servings &&
          plannedRecipe.recipe.servings > 0
          ? plannedRecipe.recipe.servings
          : 1

      const multiplier =
        plannedRecipe.selected_servings /
        originalServings

      for (const ingredient of plannedRecipe.recipe
        .ingredients) {
        const quantity =
          getIngredientQuantity(ingredient)

        const unit = getIngredientUnit(ingredient)

        if (!quantity || !unit) {
          continue
        }

        const converted = toBaseAmount(
          quantity * multiplier,
          unit,
        )

        if (!converted) {
          continue
        }

        const normalizedName =
          normalizeIngredientName(ingredient.name)

        if (!normalizedName) {
          continue
        }

        const key = `${normalizedName}:${converted.dimension}`
        const existing = requiredMap.get(key)

        const contribution: PlannedIngredientContribution =
        {
          mealPlanRecipeId: plannedRecipe.id,
          recipeId: plannedRecipe.recipe.id,
          recipeTitle:
            plannedRecipe.recipe.title,
          selectedServings:
            plannedRecipe.selected_servings,
          quantityBase: converted.amount,
          dimension: converted.dimension,
        }

        if (existing) {
          existing.requiredBase +=
            converted.amount

          existing.contributions.push(
            contribution,
          )
        } else {
          requiredMap.set(key, {
            name: ingredient.name,
            category: getIngredientCategory(
              ingredient.name,
            ),
            dimension: converted.dimension,
            requiredBase: converted.amount,
            displayUnit: unit,
            contributions: [contribution],
          })
        }
      }
    }

    const pantryMap = new Map<string, number>()

    for (const pantryItem of pantry) {
      if (
        pantryItem.quantity == null ||
        pantryItem.quantity <= 0 ||
        !pantryItem.unit
      ) {
        continue
      }

      const converted = toBaseAmount(
        pantryItem.quantity,
        pantryItem.unit,
      )

      if (!converted) {
        continue
      }

      const key = `${normalizeIngredientName(
        pantryItem.name,
      )}:${converted.dimension}`

      pantryMap.set(
        key,
        (pantryMap.get(key) ?? 0) +
        converted.amount,
      )
    }

    return Array.from(requiredMap.entries())
      .map(([key, item]) => {
        const pantryBase =
          pantryMap.get(key) ?? 0

        const toBuyBase = Math.max(
          0,
          item.requiredBase - pantryBase,
        )

        return {
          key,
          name: item.name,
          category: item.category,
          dimension: item.dimension,
          requiredBase: item.requiredBase,
          pantryBase,
          toBuyBase,
          displayUnit: item.displayUnit,
          contributions: item.contributions,
        } satisfies PlannedShoppingItem
      })
      .filter((item) => item.toBuyBase > 0)
      .sort((first, second) =>
        first.category === second.category
          ? first.name.localeCompare(
            second.name,
          )
          : first.category.localeCompare(
            second.category,
          ),
      )
  }, [mealPlan, pantry])

  const activeNames = useMemo(
    () =>
      new Set(
        (
          tab === 'grocery'
            ? groceryList
            : pantry
        ).map((item) =>
          item.name.toLowerCase(),
        ),
      ),
    [groceryList, pantry, tab],
  )

  const hasGroceryContent =
    plannedShoppingItems.length > 0 ||
    groceryList.length > 0 ||
    mealPlan.length > 0

  return {
    tab,
    setTab,

    userId,

    groceryList,
    setGroceryList,

    pantry,
    setPantry,

    mealPlan,
    setMealPlan,

    loading,
    loadError,

    actionError,
    setActionError,

    pantrySorted,
    useFirst,
    useFirstDish,
    plannedShoppingItems,

    activeNames,
    hasGroceryContent,
  }
}
