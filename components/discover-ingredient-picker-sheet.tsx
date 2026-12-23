'use client'

import BottomSheet from '@/components/bottom-sheet'
import IngredientThumb from '@/components/ingredient-thumb'
import {
  CATEGORY_ORDER,
  INGREDIENT_CATALOG,
} from '@/lib/ingredient-catalog'

type PickerMode = 'include' | 'exclude'

type Props = {
  mode: PickerMode | null
  includedIngredients: string[]
  excludedIngredients: string[]
  onClose: () => void
  onSelect: (ingredient: string) => void
}

const INGREDIENTS_BY_CATEGORY = CATEGORY_ORDER.map((category) => ({
  category,
  ingredients: INGREDIENT_CATALOG.filter(
    (ingredient) => ingredient.category === category,
  ),
})).filter((group) => group.ingredients.length > 0)

export default function DiscoverIngredientPickerSheet({
  mode,
  includedIngredients,
  excludedIngredients,
  onClose,
  onSelect,
}: Props) {
  const selectedIngredients =
    mode === 'include'
      ? includedIngredients
      : excludedIngredients

  return (
    <BottomSheet
      zIndexBase={80}
      open={mode !== null}
      onClose={onClose}
      title={
        mode === 'include'
          ? 'Must include'
          : 'Must not include'
      }
      minHeightVh={75}
    >
      <div className="flex flex-col gap-5 pb-4">
        {INGREDIENTS_BY_CATEGORY.map((group) => (
          <section key={group.category}>
            <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {group.category}
            </h3>

            <div className="flex flex-col gap-1">
              {group.ingredients.map((ingredient) => {
                const selected = selectedIngredients.includes(
                  ingredient.name,
                )

                const selectedInOtherList =
                  mode === 'include'
                    ? excludedIngredients.includes(ingredient.name)
                    : includedIngredients.includes(ingredient.name)

                return (
                  <button
                    key={ingredient.name}
                    type="button"
                    onClick={() => onSelect(ingredient.name)}
                    className="relative flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-secondary"
                  >
                    <IngredientThumb
                      name={ingredient.name}
                      className="size-10"
                    />

                    <div className="min-w-0 flex-1 pr-24">
                      <p className="truncate text-sm text-foreground">
                        {ingredient.name}
                      </p>

                      {selectedInOtherList && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Currently in{' '}
                          {mode === 'include'
                            ? 'Must not include'
                            : 'Must include'}
                        </p>
                      )}
                    </div>

                    {selected && (
                      <span
                        className={`absolute right-2 top-2 shrink-0 -rotate-12 rounded-full border-2 bg-background px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest shadow-sm ${mode === 'include'
                            ? 'border-emerald-500/70 text-emerald-700'
                            : 'border-rose-500/70 text-rose-700'
                          }`}
                      >
                        {mode === 'include'
                          ? 'Included'
                          : 'Excluded'}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </BottomSheet>
  )
}
