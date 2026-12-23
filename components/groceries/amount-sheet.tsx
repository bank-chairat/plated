'use client'

import BottomSheet from '@/components/bottom-sheet'
import { RECIPE_UNITS, type RecipeUnit } from '@/lib/unit-conversion'

type Props = {
  open: boolean
  item: { name: string; category: string } | null
  quantity: string
  unit: RecipeUnit
  adding?: boolean
  confirmLabel?: string
  zIndexBase?: number
  /** More to do with this one, on the left of the last line. */
  children?: React.ReactNode
  onClose: () => void
  onQuantityChange: (value: string) => void
  onUnitChange: (unit: RecipeUnit) => void
  onConfirm: () => void
}

export default function AmountSheet({ open, item, quantity, unit, adding = false, confirmLabel = 'Add it →', zIndexBase, children, onClose, onQuantityChange, onUnitChange, onConfirm }: Props) {
  return (
    <BottomSheet zIndexBase={zIndexBase} open={open} onClose={onClose} minHeightVh={0}>
      <div className="px-2 pb-2">
        <p className="text-[15px] font-light text-muted-foreground">How much?</p>
        <div className="flex items-baseline justify-between gap-4">
          <p className="min-w-0 font-serif text-[2.5rem] font-light leading-tight tracking-tight text-foreground">{item?.name}</p>
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            aria-label="Quantity"
            value={quantity}
            placeholder="0"
            onFocus={(event) => event.target.select()}
            onChange={(event) => onQuantityChange(event.target.value)}
            className="w-24 shrink-0 border-b border-foreground bg-transparent text-right font-serif text-[2.5rem] font-light leading-tight text-foreground outline-none placeholder:text-muted-foreground/40 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-x-5">
          {RECIPE_UNITS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={unit === option}
              onClick={() => onUnitChange(option)}
              className={`h-11 text-base font-light underline-offset-[6px] decoration-1 ${unit === option ? 'text-foreground underline' : 'text-muted-foreground'}`}
            >
              {option}
            </button>
          ))}
        </div>
        <div className="flex justify-between gap-4">
          <div className="flex gap-5">{children}</div>
          <button type="button" onClick={onConfirm} disabled={adding} className="h-12 text-[15px] text-foreground disabled:opacity-50">{confirmLabel}</button>
        </div>
      </div>
    </BottomSheet>
  )
}
