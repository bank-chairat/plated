'use client'

import BottomSheet from '@/components/bottom-sheet'
import WheelPicker from '@/components/wheel-picker'

import type { PlannedRecipe } from '@/lib/groceries/groceries-types'
import { SERVING_OPTIONS } from '@/lib/groceries/groceries-utils'

type Props = {
  open: boolean
  recipe: PlannedRecipe | null
  onClose: () => void
  onChange: (servings: number) => void
  onOpenRecipe: (recipe: PlannedRecipe) => void
  onRemove: (recipe: PlannedRecipe) => void
}

/** What you can do with a planned dish: how many it feeds, read it, or drop it. */
export default function ServingsSheet({ open, recipe, onClose, onChange, onOpenRecipe, onRemove }: Props) {
  const word = 'h-12 text-[15px] font-light'
  return (
    <BottomSheet zIndexBase={80} open={open} onClose={onClose} minHeightVh={0}>
      <p className="px-6 pb-3 text-center font-serif text-2xl font-light text-foreground text-balance">{recipe?.recipe.title}</p>
      <WheelPicker options={SERVING_OPTIONS} value={recipe?.selected_servings ?? 1} onChange={onChange} />
      {recipe && (
        <div className="flex justify-between px-2 pt-2">
          <button type="button" onClick={() => onRemove(recipe)} className={`${word} text-muted-foreground`}>Take off the plan</button>
          <button type="button" onClick={() => onOpenRecipe(recipe)} className={`${word} text-foreground`}>See the recipe →</button>
        </div>
      )}
    </BottomSheet>
  )
}
