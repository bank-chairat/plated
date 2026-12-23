import { FACTS, SECTION_TITLE } from '@/components/recipe-parts'
import type { IngredientRow, IngredientSubstitutionDraft } from '@/components/recipe-form/types'

type Props = {
  servings: number
  ingredients: IngredientRow[]
  substitutions: IngredientSubstitutionDraft[]
  onAdd: () => void
  onEdit: (rowId: string) => void
  /** Swaps are edited under an id of their own. */
  swapRowId: (substitutionId: string, itemId: string) => string
}

const amountOf = (row: { quantity: string; unit: string }) => (row.quantity ? `${row.quantity}${row.unit === 'piece' ? '' : ` ${row.unit}`}` : 'how much?')

/** Reads like the finished list. Tap a line to change it. */
export default function RecipeIngredientsEditor({ servings, ingredients, substitutions, onAdd, onEdit, swapRowId }: Props) {
  return (
    <section>
      <h2 className={`mb-1 flex min-h-11 items-center ${SECTION_TITLE}`}>Ingredients for {servings}</h2>
      <ul className="flex flex-col divide-y divide-border">
        {ingredients.map((row) => (
          <li key={row.id}>
            <button type="button" onClick={() => onEdit(row.id)} aria-label={`Change ${row.name}`} className="flex min-h-[2.8rem] w-full items-center justify-between gap-3 text-left text-[15px]">
              <span className="min-w-0 text-foreground">{row.name}</span>
              <span className={`shrink-0 ${FACTS}`}>{amountOf(row)}</span>
            </button>
            {substitutions.filter((swap) => swap.ingredientId === row.id && swap.items[0]?.name).map((swap) => (
              <button key={swap.id} type="button" onClick={() => onEdit(swapRowId(swap.id, swap.items[0].id))} aria-label={`Change swap ${swap.items[0].name}`} className={`-mt-2 flex min-h-10 w-full items-center justify-between gap-3 text-left ${FACTS}`}>
                <span className="min-w-0">or {swap.items[0].name.toLowerCase()}</span>
                <span className="shrink-0">{amountOf(swap.items[0])}</span>
              </button>
            ))}
          </li>
        ))}
        <li>
          <button type="button" onClick={onAdd} className="flex min-h-[2.8rem] w-full items-center text-left text-[15px] font-light text-muted-foreground">
            {ingredients.length === 0 ? 'Add the first ingredient' : 'Add another'}
          </button>
        </li>
      </ul>
    </section>
  )
}
