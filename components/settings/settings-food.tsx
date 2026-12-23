'use client'

import { Problem, SettingsPage } from '@/components/settings/settings-parts'
import { FACTS } from '@/components/recipe-parts'
import type { DietaryPreferences } from '@/app/actions/dietary'

type Key = keyof DietaryPreferences

export const LEFT_OUT: { key: Key; word: string }[] = [
  { key: 'glutenFree', word: 'gluten' },
  { key: 'dairyFree', word: 'dairy' },
  { key: 'eggFree', word: 'eggs' },
  { key: 'nutFree', word: 'nuts' },
  { key: 'peanutFree', word: 'peanuts' },
  { key: 'shellfishFree', word: 'shellfish' },
  { key: 'soyFree', word: 'soy' },
]

/** "Vegetarian, no nuts or soy" */
export function eatsInWords(prefs: DietaryPreferences) {
  const diet = prefs.vegan ? 'Vegan' : prefs.vegetarian ? 'Vegetarian' : ''
  const out = LEFT_OUT.filter(({ key }) => prefs[key]).map(({ word }) => word)
  const list = out.length > 1 ? `${out.slice(0, -1).join(', ')} or ${out[out.length - 1]}` : out[0]
  if (!list) return diet || 'Everything'
  return diet ? `${diet}, no ${list}` : `No ${list}`
}

/** Tap what you don't eat and it's crossed out, the same as on the shopping list. */
export default function SettingsFood({ prefs, error, onChange, onBack }: { prefs: DietaryPreferences | null; error: string | null; onChange: (next: DietaryPreferences) => void; onBack: () => void }) {
  const word = 'min-h-12 font-serif text-[2rem] font-light leading-tight tracking-tight transition-colors'
  return (
    <SettingsPage title="What you eat" onBack={onBack}>
      {prefs && (
        <>
          <div className="flex flex-wrap gap-x-6" role="radiogroup" aria-label="How you eat">
            {([['Everything', false, false], ['Vegetarian', true, false], ['Vegan', false, true]] as const).map(([label, vegetarian, vegan]) => {
              const on = prefs.vegan ? vegan : prefs.vegetarian ? vegetarian : !vegetarian && !vegan
              return (
                <button key={label} type="button" role="radio" aria-checked={on} onClick={() => onChange({ ...prefs, vegetarian, vegan })} className={`${word} ${on ? 'text-foreground' : 'text-muted-foreground/60'}`}>
                  {label}
                </button>
              )
            })}
          </div>

          <p className={`mb-1 mt-9 ${FACTS}`}>Tap anything you leave out</p>
          <div className="flex flex-wrap gap-x-6">
            {LEFT_OUT.map(({ key, word: label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={prefs[key]}
                aria-label={`Leave out ${label}`}
                onClick={() => onChange({ ...prefs, [key]: !prefs[key] })}
                className={`${word} capitalize decoration-1 ${prefs[key] ? 'text-muted-foreground/60 line-through' : 'text-foreground'}`}
              >
                {label}
              </button>
            ))}
          </div>

          <p className={`mt-9 leading-relaxed text-pretty ${FACTS}`}>
            Discover only shows dishes that fit. Cooks label their own dishes, so if you have an allergy, always check the ingredients.
          </p>
        </>
      )}
      <Problem>{error}</Problem>
    </SettingsPage>
  )
}
