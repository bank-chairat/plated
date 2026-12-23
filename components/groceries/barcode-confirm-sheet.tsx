'use client'

import BottomSheet from '@/components/bottom-sheet'
import {
  RECIPE_UNITS,
  type RecipeUnit,
} from '@/lib/unit-conversion'

type Props = {
  open: boolean
  name: string
  category: string
  categories: string[]
  quantity: string
  unit: RecipeUnit
  barcode: string | null
  imageUrl: string | null
  adding: boolean
  onClose: () => void
  onNameChange: (value: string) => void
  onCategoryChange: (value: string) => void
  onQuantityChange: (value: string) => void
  onUnitChange: (unit: RecipeUnit) => void
  onConfirm: () => void
  destination: 'grocery' | 'pantry'
}

export default function BarcodeConfirmSheet({
  open,
  name,
  category,
  categories,
  quantity,
  unit,
  barcode,
  imageUrl,
  adding,
  onClose,
  onNameChange,
  onCategoryChange,
  onQuantityChange,
  onUnitChange,
  onConfirm,
  destination,
}: Props) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={
        name
          ? 'Confirm item'
          : "Couldn't find that product"
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt=""
            className="mx-auto h-24 w-24 rounded-xl bg-secondary/50 object-contain"
          />
        )}

        {!name && barcode && (
          <p className="text-center text-sm text-muted-foreground">
            We don&apos;t have barcode {barcode} in our
            lookup yet — enter it manually below.
          </p>
        )}

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-light text-muted-foreground">
            Name
          </label>

          <input
            type="text"
            value={name}
            onChange={(event) =>
              onNameChange(event.target.value)
            }
            placeholder="Item name"
            className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-light text-muted-foreground">
            Category
          </label>

          <div className="flex flex-wrap gap-2">
            {categories.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() =>
                  onCategoryChange(option)
                }
                className={`rounded-full px-3 py-1.5 text-xs font-light transition-colors ${category === option
                    ? 'bg-foreground text-background'
                    : 'bg-secondary text-secondary-foreground'
                  }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-light text-muted-foreground">
            Quantity
          </label>

          <input
            type="number"
            min="1"
            step="any"
            inputMode="decimal"
            value={quantity}
            onChange={(event) =>
              onQuantityChange(event.target.value)
            }
            className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground outline-none"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-light text-muted-foreground">
            Unit
          </label>

          <div className="flex flex-wrap gap-2">
            {RECIPE_UNITS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() =>
                  onUnitChange(option)
                }
                className={`rounded-full px-3 py-1.5 text-xs font-light transition-colors ${unit === option
                    ? 'bg-foreground text-background'
                    : 'bg-secondary text-secondary-foreground'
                  }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onConfirm}
          disabled={!name.trim() || adding}
          className="flex h-12 w-full items-center justify-center rounded-full bg-foreground text-sm font-light text-background disabled:opacity-50"
        >
          Add to{' '}
          {destination === 'grocery'
            ? 'grocery list'
            : 'pantry'}
        </button>
      </div>
    </BottomSheet>
  )
}
