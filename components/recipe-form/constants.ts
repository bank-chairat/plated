import {
  CalendarDays,
  Heart,
  Recycle,
  Soup,
  Zap,
} from 'lucide-react'

export const DIFFICULTIES = ['Easy', 'Medium', 'Hard']

export const SPICE_LEVELS = ['Mild', 'Medium', 'Hot']

export const MAX_GALLERY_PHOTOS = 3

export const EXIT_ANIMATION_MS = 260

export const TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const minutes = (index + 1) * 5

  return {
    label: `${minutes} min`,
    value: minutes,
  }
})

export const SERVINGS_OPTIONS = Array.from(
  { length: 12 },
  (_, index) => {
    const servings = index + 1

    return {
      label: `${servings} serving${servings === 1 ? '' : 's'}`,
      value: servings,
    }
  },
)

export const TAG_OPTIONS = [
  {
    tag: 'weeknight',
    label: 'Quick weeknight',
    icon: Zap,
  },
  {
    tag: 'date-night',
    label: 'Date night',
    icon: Heart,
  },
  {
    tag: 'meal-prep',
    label: 'Meal prep Sunday',
    icon: CalendarDays,
  },
  {
    tag: 'comfort-food',
    label: 'Comfort food',
    icon: Soup,
  },
  {
    tag: 'use-up-produce',
    label: 'Use up your fridge',
    icon: Recycle,
  },
]

export const DIETARY_TAG_OPTIONS = [
  { tag: 'vegetarian', label: 'Vegetarian' },
  { tag: 'vegan', label: 'Vegan' },
  { tag: 'gluten-free', label: 'Gluten-free' },
  { tag: 'dairy-free', label: 'Dairy-free' },
  { tag: 'nut-free', label: 'Nut-free' },
  { tag: 'shellfish-free', label: 'Shellfish-free' },
  { tag: 'soy-free', label: 'Soy-free' },
  { tag: 'egg-free', label: 'Egg-free' },
  { tag: 'peanut-free', label: 'Peanut-free' },
]

export const CUISINE_TAG_OPTIONS = [
  { tag: 'italian', label: 'Italian' },
  { tag: 'mexican', label: 'Mexican' },
  { tag: 'asian', label: 'Asian' },
  { tag: 'american', label: 'American' },
  { tag: 'mediterranean', label: 'Mediterranean' },
  { tag: 'indian', label: 'Indian' },
]

export const MEAL_TYPE_TAG_OPTIONS = [
  { tag: 'breakfast', label: 'Breakfast' },
  { tag: 'lunch', label: 'Lunch' },
  { tag: 'dinner', label: 'Dinner' },
  { tag: 'dessert', label: 'Dessert' },
  { tag: 'snack', label: 'Snack' },
]
