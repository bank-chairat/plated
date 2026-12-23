export type IngredientFilterPreset =
  | 'none'
  | 'halal'
  | 'kosher'
  | 'jain'

type IngredientPreset = {
  label: string
  description: string
  excludedIngredients: string[]
}

export const INGREDIENT_FILTER_PRESETS: Record<
  IngredientFilterPreset,
  IngredientPreset
> = {
  none: {
    label: 'None',
    description: 'Build your own ingredient filters.',
    excludedIngredients: [],
  },

  halal: {
    label: 'Halal',
    description:
      'Excludes common pork and alcohol ingredients.',
    excludedIngredients: [
      'Pork',
      'Pork belly',
      'Bacon',
      'Ham',
      'Prosciutto',
      'Pancetta',
      'Lard',
      'Pork sausage',
      'Gelatin',
      'Wine',
      'Red wine',
      'White wine',
      'Beer',
      'Rum',
      'Vodka',
      'Brandy',
      'Cooking wine',
    ],
  },

  kosher: {
    label: 'Kosher',
    description:
      'Excludes common pork and shellfish ingredients.',
    excludedIngredients: [
      'Pork',
      'Pork belly',
      'Bacon',
      'Ham',
      'Prosciutto',
      'Pancetta',
      'Lard',
      'Shrimp',
      'Prawns',
      'Crab',
      'Lobster',
      'Clams',
      'Mussels',
      'Oysters',
      'Scallops',
    ],
  },

  jain: {
    label: 'Jain',
    description:
      'Excludes meat, eggs, and common root vegetables.',
    excludedIngredients: [
      'Beef',
      'Chicken',
      'Pork',
      'Lamb',
      'Turkey',
      'Duck',
      'Fish',
      'Shrimp',
      'Crab',
      'Egg',
      'Eggs',
      'Onion',
      'Red onion',
      'White onion',
      'Garlic',
      'Potato',
      'Sweet potato',
      'Carrot',
      'Radish',
      'Beetroot',
      'Ginger',
    ],
  },
}
