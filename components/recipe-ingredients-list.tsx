'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'

import { FACTS } from '@/components/recipe-parts'

export type RecipeIngredient = {
  id?: string
  name: string
  amount?: string
  quantity?: number
  unit?: string
}

export type RecipeIngredientSubstitutionItem = {
  id: string
  name: string
  quantity?: number
  unit?: string
}

export type RecipeIngredientSubstitution = {
  id: string
  ingredientId: string
  items: RecipeIngredientSubstitutionItem[]
}

type Props = {
  ingredients: RecipeIngredient[]
  substitutions?: RecipeIngredientSubstitution[]
  hideTitle?: boolean
  headerRight?: React.ReactNode
  /** Continues the title, such as "for 2". */
  titleExtra?: React.ReactNode

  // Fires whenever the person swaps an ingredient for one of its
  // substitutions (or swaps back), with the full ingredient list as it
  // should now be treated for things like nutrition — the swapped
  // ingredient's row replaced by the chosen substitution's name/amount.
  // Also fires once on mount with the unmodified list, so a parent can
  // always source its "current" ingredients from here instead of having
  // two sources of truth.
  onIngredientsChange?: (
    ingredients: RecipeIngredient[],
    hasActiveSubstitution: boolean,
  ) => void

  activeSubstitutionSelections?: Record<string, string>
  onActiveSubstitutionSelectionsChange?: (
    selections: Record<string, string>,
  ) => void

  /** Same order as `ingredients`: the ones not at home say "to buy". */
  ownership?: boolean[]

  // Kept for compatibility with existing recipe-sheet calls.
  userId?: string
  recipeTitle?: string
  existingGroceryNames?: string[]
}

function formatIngredientAmount(
  ingredient: Pick<
    RecipeIngredient,
    'amount' | 'quantity' | 'unit'
  >,
) {
  const amount =
    ingredient.amount ||
    (ingredient.quantity ? `${ingredient.quantity} ${ingredient.unit ?? ''}` : '')

  return amount.replace(/ pieces?$/, '').trim() // "5 piece" reads better as just "5"
}

export default function RecipeIngredientsList({
  ingredients,
  substitutions = [],
  hideTitle = false,
  headerRight,
  titleExtra,
  ownership,
  onIngredientsChange,
  activeSubstitutionSelections,
  onActiveSubstitutionSelectionsChange,
}: Props) {
  // Maps an ingredient's id to the substitution item id currently
  // standing in for it, if the person has swapped it. Absent entries
  // mean "use the recipe's original ingredient."
  const [
    internalActiveSubstitutionSelections,
    setInternalActiveSubstitutionSelections,
  ] = useState<Record<string, string>>({})

  const activeSubstitutionByIngredientId =
    activeSubstitutionSelections ??
    internalActiveSubstitutionSelections

  function toggleSubstitutionSelection(
    ingredientId: string,
    itemId: string,
  ) {
    const next = {
      ...activeSubstitutionByIngredientId,
    }

    if (next[ingredientId] === itemId) {
      // Tapping the already-active substitution swaps back to the
      // recipe's original ingredient.
      delete next[ingredientId]
    } else {
      next[ingredientId] = itemId
    }

    if (activeSubstitutionSelections === undefined) {
      setInternalActiveSubstitutionSelections(next)
    }

    onActiveSubstitutionSelectionsChange?.(next)
  }

  const effectiveIngredients = useMemo(() => {
    return ingredients.map((ingredient) => {
      const ingredientId = ingredient.id ?? ''
      const activeItemId =
        activeSubstitutionByIngredientId[ingredientId]

      if (!activeItemId) {
        return ingredient
      }

      const activeItem = substitutions
        .filter(
          (substitution) =>
            substitution.ingredientId === ingredientId,
        )
        .flatMap((substitution) => substitution.items)
        .find((item) => item.id === activeItemId)

      if (!activeItem) {
        return ingredient
      }

      return {
        id: ingredient.id,
        name: activeItem.name,
        quantity: activeItem.quantity,
        unit: activeItem.unit,
      }
    })
  }, [
    ingredients,
    substitutions,
    activeSubstitutionByIngredientId,
  ])

  const hasActiveSubstitution =
    Object.keys(activeSubstitutionByIngredientId).length > 0

  useEffect(() => {
    onIngredientsChange?.(
      effectiveIngredients,
      hasActiveSubstitution,
    )
    // onIngredientsChange is expected to be stable (or the caller
    // should accept re-firing) — only the actual ingredient data
    // should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveIngredients, hasActiveSubstitution])

  return (
    <section className="relative">
      <div className="mb-1 flex min-h-11 items-center justify-between gap-2">
        {!hideTitle && (
          <h2 className="font-serif text-2xl font-light tracking-tight text-foreground">
            Ingredients
            {titleExtra}
          </h2>
        )}

        {headerRight && (
          <div className="ml-auto flex items-center">
            {headerRight}
          </div>
        )}
      </div>

      <ul className="flex flex-col divide-y divide-border">
        {ingredients.map((ingredient, index) => {
          const ingredientId =
            ingredient.id ?? ''

          const activeItemId =
            activeSubstitutionByIngredientId[ingredientId]

          const ingredientSubstitutions =
            ingredientId
              ? substitutions.filter(
                (substitution) =>
                  substitution.ingredientId ===
                  ingredientId,
              )
              : []

          const displayedIngredient =
            effectiveIngredients[index] ?? ingredient

          const amount =
            formatIngredientAmount(displayedIngredient)

          return (
            <motion.li
              key={
                ingredient.id ??
                `${ingredient.name}-${index}`
              }
              initial={{
                opacity: 0,
                y: 6,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              transition={{
                delay: index * 0.05,
                duration: 0.25,
                ease: 'easeOut',
              }}
            >
              <div>
                <div className="flex min-h-11 items-center gap-3 py-2.5 text-[15px]">
                  <span className="min-w-0">
                    {displayedIngredient.name}
                    {ownership && !ownership[index] && <span className={`ml-2.5 ${FACTS}`}>to buy</span>}
                  </span>
                  <span className="ml-auto shrink-0 text-sm text-muted-foreground">{amount}</span>
                </div>

                {/* The other choices for this line. Tap one and the two trade places. */}
                {[
                  ...(activeItemId ? [{ id: activeItemId, shown: ingredient as Omit<RecipeIngredient, 'id'> }] : []),
                  ...ingredientSubstitutions.flatMap(({ items }) => items).filter(({ id }) => id !== activeItemId).map((item) => ({ id: item.id, shown: item })),
                ].map(({ id, shown }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleSubstitutionSelection(ingredientId, id)}
                    aria-label={`Use ${shown.name.toLowerCase()} instead`}
                    className={`-mt-2.5 flex min-h-11 w-full items-center justify-between gap-3 text-left ${FACTS}`}
                  >
                    <span className="min-w-0">or {shown.name.toLowerCase()}</span>
                    <span className="shrink-0">{formatIngredientAmount(shown)}</span>
                  </button>
                ))}
              </div>
            </motion.li>
          )
        })}
      </ul>
    </section>
  )
}
