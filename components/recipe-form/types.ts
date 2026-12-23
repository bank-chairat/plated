import type { RecipeUnit } from '@/lib/unit-conversion'

export type PairingRecipe = {
  id: string
  title: string
  image: string | null
  user_id: string
  ownerName: string | null
  ownerHandle: string | null
}

export type PairingDraft = {
  type: 'Side' | 'Drink' | 'Music'
  label: string

  matchedRecipe?: PairingRecipe | null

  artist?: string
  artworkUrl?: string
  previewUrl?: string
  storeUrl?: string
}

export type SubstitutionItemDraft = {
  id: string
  name: string
  quantity: string
  unit: RecipeUnit
}

export type IngredientSubstitutionDraft = {
  id: string
  ingredientId: string
  title: string
  note: string
  items: SubstitutionItemDraft[]
}

export type InitialRecipe = {
  title: string
  image: string | null
  plate_image?: string | null
  images: string[] | null
  time_minutes: number
  servings: number | null
  difficulty: string
  spice_level: string | null
  appliances: string[] | null
  tags: string[] | null

  ingredients: {
    id?: string
    name: string
    amount?: string
    quantity?: number
    unit?: string
  }[]

  steps: string[]
  pairings: PairingDraft[] | null
}

export type CreateRecipeFormProps = {
  userId: string
  authorName: string
  authorImage: string | null
  authorLevel: string
  onClose?: () => void
  mode?: 'create' | 'edit'
  recipeId?: string
  initialRecipe?: InitialRecipe
  onBack?: () => void
  onSaved?: (recipeId?: string) => void
}

export type IngredientRow = {
  id: string
  name: string
  quantity: string
  unit: RecipeUnit
}

export type StepRow = {
  id: string
  text: string
}

export type GalleryPhoto = {
  id: string
  file: File | null
  preview: string
}
