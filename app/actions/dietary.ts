'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export type DietaryPreferences = {
  vegetarian: boolean
  vegan: boolean
  glutenFree: boolean
  dairyFree: boolean
  nutFree: boolean
  shellfishFree: boolean
  soyFree: boolean
  eggFree: boolean
  peanutFree: boolean
}

const DEFAULT_PREFERENCES: DietaryPreferences = {
  vegetarian: false,
  vegan: false,
  glutenFree: false,
  dairyFree: false,
  nutFree: false,
  shellfishFree: false,
  soyFree: false,
  eggFree: false,
  peanutFree: false,
}

// Returns defaults (not an error) if the user has never saved a preference —
// the row is only created on first write, same as notification_preferences.
export async function getDietaryPreferences(): Promise<DietaryPreferences> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data, error } = await supabase
    .from('dietary_preferences')
    .select('vegetarian, vegan, gluten_free, dairy_free, nut_free, shellfish_free, soy_free, egg_free, peanut_free')
    .eq('user_id', user.id)
    .maybeSingle()

  if (error) {
    console.error('Failed to load dietary preferences:', error)
    return DEFAULT_PREFERENCES
  }

  if (!data) return DEFAULT_PREFERENCES

  return {
    vegetarian: data.vegetarian,
    vegan: data.vegan,
    glutenFree: data.gluten_free,
    dairyFree: data.dairy_free,
    nutFree: data.nut_free,
    shellfishFree: data.shellfish_free,
    soyFree: data.soy_free,
    eggFree: data.egg_free,
    peanutFree: data.peanut_free,
  }
}

export async function updateDietaryPreferences(
  preferences: DietaryPreferences,
): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { error } = await supabase.from('dietary_preferences').upsert({
    user_id: user.id,
    vegetarian: preferences.vegetarian,
    vegan: preferences.vegan,
    gluten_free: preferences.glutenFree,
    dairy_free: preferences.dairyFree,
    nut_free: preferences.nutFree,
    shellfish_free: preferences.shellfishFree,
    soy_free: preferences.soyFree,
    egg_free: preferences.eggFree,
    peanut_free: preferences.peanutFree,
  })

  if (error) {
    console.error('Failed to save dietary preferences:', error)
    throw new Error('Could not save your dietary preferences — please try again.')
  }
}

// Called on both "Save and continue" and "Skip for now" — onboarding is
// considered complete either way. Separate from updateDietaryPreferences
// so skipping doesn't need to write a (pointless) all-false preferences row
// just to satisfy this flag.
export async function completeOnboarding(): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { error } = await supabase
    .from('profiles')
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq('id', user.id)

  if (error) {
    console.error('Failed to mark onboarding complete:', error)
    throw new Error('Something went wrong — please try again.')
  }

  // The (app) layout reads onboarding_completed_at on every request to
  // decide whether to redirect here — revalidate so it sees the fresh
  // value immediately instead of a cached stale profile.
  revalidatePath('/', 'layout')
}
