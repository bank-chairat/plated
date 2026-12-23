import {
  CATEGORY_ORDER as categoryOrder,
  INGREDIENT_CATALOG,
} from '@/lib/ingredient-catalog'
import { normalizeIngredientName } from '@/lib/match'
import type { RecipeUnit } from '@/lib/unit-conversion'

import type {
  PlannedRecipeData,
  RecipeIngredient,
  UnitDimension,
} from './groceries-types'

export const MIN_SERVINGS = 1
export const MAX_SERVINGS = 24

export const SERVING_OPTIONS = Array.from(
  { length: MAX_SERVINGS - MIN_SERVINGS + 1 },
  (_, index) => {
    const value = MIN_SERVINGS + index

    return {
      value,
      label: `${value} ${value === 1 ? 'serving' : 'servings'
        }`,
    }
  },
)

const WEIGHT_TO_GRAMS: Partial<
  Record<RecipeUnit, number>
> = {
  g: 1,
  kg: 1000,
  oz: 28.35,
  lb: 453.592,
}

const VOLUME_TO_ML: Partial<
  Record<RecipeUnit, number>
> = {
  ml: 1,
  l: 1000,
  tsp: 4.92892,
  tbsp: 14.7868,
  cup: 236.588,
}

export function groupByCategory<
  T extends { category: string },
>(items: T[]) {
  const groups = new Map<string, T[]>()

  for (const category of categoryOrder) {
    const inCategory = items.filter(
      (item) => item.category === category,
    )

    if (inCategory.length > 0) {
      groups.set(category, inCategory)
    }
  }

  const rest = items.filter(
    (item) =>
      !categoryOrder.includes(item.category),
  )

  if (rest.length > 0) {
    groups.set('Other', [
      ...(groups.get('Other') ?? []),
      ...rest,
    ])
  }

  return groups
}

export function roundAmount(value: number) {
  if (Number.isInteger(value)) {
    return value
  }

  if (value >= 100) {
    return Math.round(value)
  }

  if (value >= 10) {
    return Math.round(value * 10) / 10
  }

  return Math.round(value * 100) / 100
}

export function parseQuantityFromAmount(
  amount?: string,
) {
  if (!amount) {
    return null
  }

  const normalized = amount.trim()

  const mixedFraction = normalized.match(
    /^(\d+)\s+(\d+)\/(\d+)/,
  )

  if (mixedFraction) {
    const whole = Number(mixedFraction[1])
    const numerator = Number(mixedFraction[2])
    const denominator = Number(mixedFraction[3])

    if (denominator > 0) {
      return whole + numerator / denominator
    }
  }

  const fraction = normalized.match(
    /^(\d+)\/(\d+)/,
  )

  if (fraction) {
    const numerator = Number(fraction[1])
    const denominator = Number(fraction[2])

    if (denominator > 0) {
      return numerator / denominator
    }
  }

  const decimal = normalized.match(
    /^(\d+(?:\.\d+)?)/,
  )

  if (!decimal) {
    return null
  }

  const value = Number(decimal[1])

  return Number.isFinite(value)
    ? value
    : null
}

export function parseUnitFromAmount(
  amount?: string,
): RecipeUnit | null {
  if (!amount) {
    return null
  }

  const normalized = amount.toLowerCase()

  const aliases: {
    pattern: RegExp
    unit: RecipeUnit
  }[] = [
      {
        pattern: /\bkilograms?\b|\bkgs?\b/,
        unit: 'kg',
      },
      {
        pattern: /\bgrams?\b|\bg\b/,
        unit: 'g',
      },
      {
        pattern:
          /\bmillilit(?:er|re)s?\b|\bml\b/,
        unit: 'ml',
      },
      {
        pattern: /\blit(?:er|re)s?\b|\bl\b/,
        unit: 'l',
      },
      {
        pattern: /\bteaspoons?\b|\btsp\b/,
        unit: 'tsp',
      },
      {
        pattern: /\btablespoons?\b|\btbsp\b/,
        unit: 'tbsp',
      },
      {
        pattern: /\bcups?\b/,
        unit: 'cup',
      },
      {
        pattern: /\bounces?\b|\boz\b/,
        unit: 'oz',
      },
      {
        pattern: /\bpounds?\b|\blbs?\b/,
        unit: 'lb',
      },
      {
        pattern:
          /\bpieces?\b|\bpcs?\b|\bcloves?\b|\bslices?\b|\bcans?\b/,
        unit: 'piece',
      },
    ]

  return (
    aliases.find(({ pattern }) =>
      pattern.test(normalized),
    )?.unit ?? null
  )
}

export function getIngredientQuantity(
  ingredient: RecipeIngredient,
) {
  const structured = Number(
    ingredient.quantity,
  )

  if (
    Number.isFinite(structured) &&
    structured > 0
  ) {
    return structured
  }

  return parseQuantityFromAmount(
    ingredient.amount,
  )
}

export function getIngredientUnit(
  ingredient: RecipeIngredient,
): RecipeUnit | null {
  return (
    ingredient.unit ??
    parseUnitFromAmount(ingredient.amount)
  )
}

export function getDimension(
  unit: RecipeUnit,
): UnitDimension {
  if (unit === 'piece') {
    return 'count'
  }

  if (unit in WEIGHT_TO_GRAMS) {
    return 'weight'
  }

  return 'volume'
}

export function toBaseAmount(
  quantity: number,
  unit: RecipeUnit,
): {
  amount: number
  dimension: UnitDimension
} | null {
  if (
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    return null
  }

  if (unit === 'piece') {
    return {
      amount: quantity,
      dimension: 'count',
    }
  }

  const weightMultiplier =
    WEIGHT_TO_GRAMS[unit]

  if (weightMultiplier) {
    return {
      amount:
        quantity * weightMultiplier,
      dimension: 'weight',
    }
  }

  const volumeMultiplier =
    VOLUME_TO_ML[unit]

  if (volumeMultiplier) {
    return {
      amount:
        quantity * volumeMultiplier,
      dimension: 'volume',
    }
  }

  return null
}

export function chooseDisplayUnit(
  amountBase: number,
  dimension: UnitDimension,
): RecipeUnit {
  if (dimension === 'count') {
    return 'piece'
  }

  if (dimension === 'weight') {
    return amountBase >= 1000
      ? 'kg'
      : 'g'
  }

  return amountBase >= 1000
    ? 'l'
    : 'ml'
}

export function fromBaseAmount(
  amountBase: number,
  unit: RecipeUnit,
) {
  if (unit === 'piece') {
    return amountBase
  }

  const weightMultiplier =
    WEIGHT_TO_GRAMS[unit]

  if (weightMultiplier) {
    return amountBase / weightMultiplier
  }

  const volumeMultiplier =
    VOLUME_TO_ML[unit]

  if (volumeMultiplier) {
    return amountBase / volumeMultiplier
  }

  return amountBase
}

export function formatBaseAmount(
  amountBase: number,
  dimension: UnitDimension,
  preferredUnit?: RecipeUnit,
) {
  const displayUnit =
    preferredUnit &&
      getDimension(preferredUnit) ===
      dimension
      ? preferredUnit
      : chooseDisplayUnit(
        amountBase,
        dimension,
      )

  const displayAmount = fromBaseAmount(
    amountBase,
    displayUnit,
  )

  return `${roundAmount(
    displayAmount,
  )} ${displayUnit}`
}

/** "4 piece" reads better as "4". Takes a number and unit, or text that is already put together. */
export function amountInWords(quantity: number | string | null, unit?: RecipeUnit | null) {
  if (typeof quantity === 'string') return quantity.replace(/ piece$/, '')
  if (!quantity || quantity <= 0) return ''
  return unit && unit !== 'piece' ? `${roundAmount(quantity)} ${unit}` : `${roundAmount(quantity)}`
}

export function getIngredientCategory(
  name: string,
) {
  return (
    INGREDIENT_CATALOG.find(
      (ingredient) =>
        normalizeIngredientName(
          ingredient.name,
        ) ===
        normalizeIngredientName(name),
    )?.category ?? 'Other'
  )
}

export function normalizeJoinedRecipe(
  value: unknown,
): PlannedRecipeData | null {
  if (!value) {
    return null
  }

  const recipe = Array.isArray(value)
    ? value[0]
    : value

  if (
    !recipe ||
    typeof recipe !== 'object' ||
    !('id' in recipe) ||
    !('title' in recipe)
  ) {
    return null
  }

  const typed = recipe as {
    id: string
    title: string
    image?: string | null
    plate_image?: string | null
    servings?: number | null
    ingredients?:
    | RecipeIngredient[]
    | null
  }

  return {
    id: typed.id,
    title: typed.title,
    image: typed.image ?? null,
    plate_image: typed.plate_image ?? null,
    servings: typed.servings ?? null,
    ingredients: Array.isArray(
      typed.ingredients,
    )
      ? typed.ingredients
      : [],
  }
}
