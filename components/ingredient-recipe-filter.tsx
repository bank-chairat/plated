'use client'

import { LockKeyhole, Plus, X } from 'lucide-react'

import {
  INGREDIENT_FILTER_PRESETS,
  type IngredientFilterPreset,
} from '@/lib/ingredient-filter-presets'

type MatchMode = 'all' | 'any'

type Props = {
  isPremium: boolean

  preset: IngredientFilterPreset
  onPresetChange: (preset: IngredientFilterPreset) => void

  includedIngredients: string[]
  excludedIngredients: string[]
  matchMode: MatchMode

  onOpenIncludePicker: () => void
  onOpenExcludePicker: () => void
  onRemoveIncluded: (ingredient: string) => void
  onRemoveExcluded: (ingredient: string) => void
  onMatchModeChange: (mode: MatchMode) => void
  onPremiumRequired: () => void
}

export default function IngredientRecipeFilter({
  isPremium,
  preset,
  onPresetChange,
  includedIngredients,
  excludedIngredients,
  matchMode,
  onOpenIncludePicker,
  onOpenExcludePicker,
  onRemoveIncluded,
  onRemoveExcluded,
  onMatchModeChange,
  onPremiumRequired,
}: Props) {
  function requirePremium(action: () => void) {
    if (!isPremium) {
      onPremiumRequired()
      return
    }

    action()
  }

  return (
    <div className="relative px-4 pb-6">
      <div
        className={`flex flex-col gap-6 ${isPremium ? '' : 'opacity-45'
          }`}
      >
        <div>
          <div className="mb-2">
            <h3 className="text-sm font-semibold text-foreground">
              Dietary preset
            </h3>

            <p className="mt-0.5 text-xs text-muted-foreground">
              Automatically add common ingredient restrictions.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              Object.entries(INGREDIENT_FILTER_PRESETS) as [
                IngredientFilterPreset,
                (typeof INGREDIENT_FILTER_PRESETS)[IngredientFilterPreset],
              ][]
            ).map(([key, option]) => {
              const active = preset === key

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!isPremium}
                  onClick={() => onPresetChange(key)}
                  className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${active
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border text-foreground'
                    } disabled:cursor-default`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>

          {preset !== 'none' && (
            <div className="mt-3 rounded-xl border border-border bg-card px-3 py-2.5">
              <p className="text-xs text-muted-foreground">
                {
                  INGREDIENT_FILTER_PRESETS[preset]
                    .description
                }
              </p>

              <p className="mt-1 text-[11px] text-muted-foreground/80">
                Ingredient-based filtering only. Certification and
                preparation methods are not verified.
              </p>
            </div>
          )}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Must include
              </h3>

              <p className="mt-0.5 text-xs text-muted-foreground">
                Only show recipes containing these ingredients.
              </p>
            </div>

            {!isPremium && (
              <span className="rounded-full bg-accent px-2 py-1 text-[11px] font-semibold text-primary">
                Premium
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {includedIngredients.map((ingredient) => (
              <span
                key={ingredient}
                className="flex items-center gap-1 rounded-full border border-border bg-card py-1.5 pl-3 pr-1.5 text-sm text-foreground"
              >
                {ingredient}

                <button
                  type="button"
                  disabled={!isPremium}
                  onClick={() => onRemoveIncluded(ingredient)}
                  aria-label={`Remove ${ingredient}`}
                  className="flex size-5 items-center justify-center rounded-full text-muted-foreground"
                >
                  <X size={13} />
                </button>
              </span>
            ))}

            <button
              type="button"
              disabled={!isPremium}
              onClick={() =>
                requirePremium(onOpenIncludePicker)
              }
              className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground disabled:cursor-default"
            >
              <Plus size={14} />
              Add ingredient
            </button>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-foreground">
            Matching
          </h3>

          <div className="flex gap-2">
            {(['all', 'any'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                disabled={!isPremium}
                onClick={() =>
                  requirePremium(() =>
                    onMatchModeChange(mode),
                  )
                }
                className={`rounded-full border px-3 py-1.5 text-sm font-medium ${matchMode === mode
                  ? 'border-foreground bg-foreground text-background'
                  : 'border-border text-foreground'
                  } disabled:cursor-default`}
              >
                {mode === 'all'
                  ? 'All selected'
                  : 'Any selected'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2">
            <h3 className="text-sm font-semibold text-foreground">
              Must not include
            </h3>

            <p className="mt-0.5 text-xs text-muted-foreground">
              Hide recipes containing these ingredients.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {excludedIngredients.map((ingredient) => (
              <span
                key={ingredient}
                className="flex items-center gap-1 rounded-full border border-border bg-card py-1.5 pl-3 pr-1.5 text-sm text-foreground"
              >
                {ingredient}

                <button
                  type="button"
                  disabled={!isPremium}
                  onClick={() => onRemoveExcluded(ingredient)}
                  aria-label={`Remove ${ingredient}`}
                  className="flex size-5 items-center justify-center rounded-full text-muted-foreground"
                >
                  <X size={13} />
                </button>
              </span>
            ))}

            <button
              type="button"
              disabled={!isPremium}
              onClick={() =>
                requirePremium(onOpenExcludePicker)
              }
              className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground disabled:cursor-default"
            >
              <Plus size={14} />
              Add ingredient
            </button>
          </div>
        </div>
      </div>

      {!isPremium && (
        <button
          type="button"
          onClick={onPremiumRequired}
          aria-label="Unlock ingredient filters with Premium"
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl"
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-card shadow-sm">
            <LockKeyhole size={18} />
          </span>

          <span className="text-sm font-semibold text-foreground">
            Unlock ingredient filters
          </span>

          <span className="max-w-[240px] text-center text-xs text-muted-foreground">
            Upgrade to Premium to find recipes with or without
            specific ingredients.
          </span>
        </button>
      )}
    </div>
  )
}
