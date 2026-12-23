'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'

import BottomSheet from '@/components/bottom-sheet'
import RecipeIngredientsList, {
  type RecipeIngredientSubstitution,
} from '@/components/recipe-ingredients-list'
import WheelPicker from '@/components/wheel-picker'
import { createClient } from '@/lib/supabase/client'

export type ScalableIngredient = {
  id?: string
  name: string
  amount?: string
  quantity?: number
  unit?: string
}

type Props = {
  recipeId: string
  ingredients: ScalableIngredient[]
  substitutions?: RecipeIngredientSubstitution[]
  servings?: number | null
  ownership: boolean[]
  userId: string
  recipeTitle: string
  onIngredientsChange?: (
    ingredients: ScalableIngredient[],
    hasActiveSubstitution: boolean,
  ) => void
}

const MIN_SERVINGS = 1
const MAX_SERVINGS = 24

const SERVINGS_OPTIONS = Array.from(
  {
    length: MAX_SERVINGS - MIN_SERVINGS + 1,
  },
  (_, index) => {
    const value = MIN_SERVINGS + index

    return {
      value,
      label: `${value} ${value === 1 ? 'serving' : 'servings'}`,
    }
  },
)

function roundQuantity(value: number) {
  if (Number.isInteger(value)) {
    return value
  }

  return Math.round(value * 100) / 100
}

function formatQuantity(value: number) {
  const rounded = roundQuantity(value)
  const whole = Math.floor(rounded)
  const decimal = rounded - whole

  const fractions = [
    { value: 0.125, label: '⅛' },
    { value: 0.25, label: '¼' },
    { value: 0.333, label: '⅓' },
    { value: 0.5, label: '½' },
    { value: 0.667, label: '⅔' },
    { value: 0.75, label: '¾' },
  ]

  const matchedFraction = fractions.find(
    (fraction) =>
      Math.abs(decimal - fraction.value) < 0.025,
  )

  if (!matchedFraction) {
    return String(rounded)
  }

  if (whole === 0) {
    return matchedFraction.label
  }

  return `${whole} ${matchedFraction.label}`
}

function parseQuantityFromAmount(amount?: string) {
  if (!amount) {
    return null
  }

  const normalized = amount.trim()

  const mixedFractionMatch = normalized.match(
    /^(\d+)\s+(\d+)\/(\d+)/,
  )

  if (mixedFractionMatch) {
    const whole = Number(mixedFractionMatch[1])
    const numerator = Number(mixedFractionMatch[2])
    const denominator = Number(mixedFractionMatch[3])

    if (denominator !== 0) {
      return whole + numerator / denominator
    }
  }

  const fractionMatch = normalized.match(
    /^(\d+)\/(\d+)/,
  )

  if (fractionMatch) {
    const numerator = Number(fractionMatch[1])
    const denominator = Number(fractionMatch[2])

    if (denominator !== 0) {
      return numerator / denominator
    }
  }

  const decimalMatch = normalized.match(
    /^(\d+(?:\.\d+)?)/,
  )

  if (!decimalMatch) {
    return null
  }

  const value = Number(decimalMatch[1])

  return Number.isFinite(value) ? value : null
}

function extractUnitFromAmount(amount?: string) {
  if (!amount) {
    return ''
  }

  return amount
    .trim()
    .replace(
      /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*/,
      '',
    )
}

function scaleIngredient<T extends ScalableIngredient>(
  ingredient: T,
  multiplier: number,
): T {
  const structuredQuantity = Number(
    ingredient.quantity,
  )

  const quantity =
    Number.isFinite(structuredQuantity) &&
      structuredQuantity > 0
      ? structuredQuantity
      : parseQuantityFromAmount(ingredient.amount)

  if (quantity === null || quantity <= 0) {
    return ingredient
  }

  const scaledQuantity = roundQuantity(
    quantity * multiplier,
  )

  const unit =
    ingredient.unit ||
    extractUnitFromAmount(ingredient.amount)

  return {
    ...ingredient,
    quantity: scaledQuantity,
    unit,
    amount: [formatQuantity(scaledQuantity), unit]
      .filter(Boolean)
      .join(' '),
  } as T
}

function isSelectionMap(
  value: unknown,
): value is Record<string, string> {
  return (
    value != null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.values(value).every(
      (itemId) => typeof itemId === 'string',
    )
  )
}

export default function ScalableRecipeIngredients({
  recipeId,
  ingredients,
  substitutions = [],
  servings,
  ownership,
  userId,
  recipeTitle,
  onIngredientsChange,
}: Props) {
  const originalServings =
    servings && servings > 0 ? servings : 1

  const [selectedServings, setSelectedServings] =
    useState(originalServings)

  const [servingsSheetOpen, setServingsSheetOpen] =
    useState(false)

  const [addingToPlan, setAddingToPlan] =
    useState(false)

  // What the meal plan has now, or null when this recipe isn't in it.
  const [planned, setPlanned] =
    useState<{ servings: number; swaps: string } | null>(null)

  const [mealPlanError, setMealPlanError] =
    useState<string | null>(null)

  const [substitutionSelections, setSubstitutionSelections] =
    useState<Record<string, string>>({})

  const onIngredientsChangeRef = useRef(
    onIngredientsChange,
  )

  useEffect(() => {
    onIngredientsChangeRef.current = onIngredientsChange
  }, [onIngredientsChange])

  useEffect(() => {
    setSelectedServings(originalServings)
    setServingsSheetOpen(false)
    setMealPlanError(null)
    setSubstitutionSelections({})
  }, [originalServings, recipeId])

  useEffect(() => {
    let cancelled = false

    async function loadMealPlanState() {
      const supabase = createClient()

      const { data, error } = await supabase
        .from('meal_plan_recipes')
        .select(
          'selected_servings, substitution_selections',
        )
        .eq('user_id', userId)
        .eq('recipe_id', recipeId)
        .maybeSingle()

      if (cancelled) {
        return
      }

      if (error) {
        console.error(
          'Failed to load meal plan state:',
          error,
        )
        return
      }

      if (data) {
        setPlanned({
          servings: data.selected_servings,
          swaps: JSON.stringify(data.substitution_selections ?? {}),
        })

        if (
          typeof data.selected_servings === 'number' &&
          data.selected_servings >= MIN_SERVINGS
        ) {
          setSelectedServings(
            Math.min(
              MAX_SERVINGS,
              data.selected_servings,
            ),
          )
        }

        setSubstitutionSelections(
          isSelectionMap(data.substitution_selections)
            ? data.substitution_selections
            : {},
        )
      } else {
        setPlanned(null)
        setSubstitutionSelections({})
      }
    }

    void loadMealPlanState()

    return () => {
      cancelled = true
    }
  }, [recipeId, userId])

  const effectiveBaseIngredients = useMemo(() => {
    return ingredients.map((ingredient) => {
      const ingredientId = ingredient.id ?? ''
      const selectedItemId =
        substitutionSelections[ingredientId]

      if (!selectedItemId) {
        return ingredient
      }

      const selectedItem = substitutions
        .filter(
          (substitution) =>
            substitution.ingredientId === ingredientId,
        )
        .flatMap((substitution) => substitution.items)
        .find((item) => item.id === selectedItemId)

      if (!selectedItem) {
        return ingredient
      }

      return {
        id: ingredient.id,
        name: selectedItem.name,
        quantity: selectedItem.quantity,
        unit: selectedItem.unit,
      }
    })
  }, [
    ingredients,
    substitutions,
    substitutionSelections,
  ])

  const hasActiveSubstitution =
    Object.keys(substitutionSelections).length > 0

  useEffect(() => {
    onIngredientsChangeRef.current?.(
      effectiveBaseIngredients,
      hasActiveSubstitution,
    )
  }, [
    effectiveBaseIngredients,
    hasActiveSubstitution,
  ])

  const multiplier =
    selectedServings / originalServings

  const scaledIngredients = useMemo(
    () =>
      ingredients.map((ingredient) =>
        scaleIngredient(ingredient, multiplier),
      ),
    [ingredients, multiplier],
  )

  const scaledSubstitutions = useMemo(
    () =>
      substitutions.map((substitution) => ({
        ...substitution,
        items: substitution.items.map((item) =>
          scaleIngredient(item, multiplier),
        ),
      })),
    [substitutions, multiplier],
  )

  const somethingToBuy = ownership.includes(false)

  async function addRecipeToMealPlan() {
    if (addingToPlan) {
      return
    }

    setAddingToPlan(true)
    setMealPlanError(null)

    const supabase = createClient()

    const { error } = await supabase
      .from('meal_plan_recipes')
      .upsert(
        {
          user_id: userId,
          recipe_id: recipeId,
          selected_servings: selectedServings,
          selected_ingredients: effectiveBaseIngredients,
          substitution_selections: substitutionSelections,
        },
        {
          onConflict: 'user_id,recipe_id',
        },
      )

    setAddingToPlan(false)

    if (error) {
      console.error(
        'Failed to add recipe to meal plan:',
        error,
      )

      setMealPlanError(
        'Could not add this recipe to your meal plan.',
      )

      return
    }

    setPlanned({
      servings: selectedServings,
      swaps: JSON.stringify(substitutionSelections),
    })
  }

  const planIsCurrent =
    planned !== null &&
    planned.servings === selectedServings &&
    planned.swaps === JSON.stringify(substitutionSelections)

  return (
    <section>
      <RecipeIngredientsList
        ingredients={scaledIngredients}
        substitutions={scaledSubstitutions}
        ownership={ownership}
        activeSubstitutionSelections={
          substitutionSelections
        }
        onActiveSubstitutionSelectionsChange={
          setSubstitutionSelections
        }
        titleExtra={
          <>
            {' for '}
            <button
              type="button"
              onClick={() => setServingsSheetOpen(true)}
              aria-label={`For ${selectedServings}. Change servings`}
              className="relative border-b border-foreground px-1 font-light leading-none after:absolute after:-inset-3 after:content-['']"
            >
              {selectedServings}
            </button>
          </>
        }
      />

      {planIsCurrent ? (
        <p className="mt-3 flex min-h-11 items-center justify-end text-[15px] font-light text-muted-foreground">
          {/* The grocery page lists what planned recipes still need by itself. */}
          Planned{somethingToBuy && '. What you need is in groceries.'}
        </p>
      ) : (
        <button
          type="button"
          onClick={addRecipeToMealPlan}
          disabled={addingToPlan}
          className="ml-auto mt-3 flex h-11 items-center gap-1.5 text-[15px] text-foreground disabled:opacity-50"
        >
          {planned ? `Change plan to ${selectedServings}` : 'Plan this meal'}
          <ArrowRight size={16} strokeWidth={1.5} />
        </button>
      )}

      {mealPlanError && (
        <p className="mt-2 text-xs text-destructive">
          {mealPlanError}
        </p>
      )}

      <BottomSheet
        zIndexBase={80}
        open={servingsSheetOpen}
        onClose={() =>
          setServingsSheetOpen(false)
        }
        title="Servings"
        minHeightVh={0}
      >
        <WheelPicker
          options={SERVINGS_OPTIONS}
          value={selectedServings}
          onChange={setSelectedServings}
        />
      </BottomSheet>
    </section>
  )
}
