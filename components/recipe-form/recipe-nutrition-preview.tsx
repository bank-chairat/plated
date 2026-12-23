'use client'

import { FACTS, SECTION_TITLE } from '@/components/recipe-parts'

type NutritionPreview = {
  caloriesPerServing: number
  proteinGPerServing: number
  carbsGPerServing: number
  fatGPerServing: number
  skippedIngredients: string[]
}

type Props = {
  nutrition: NutritionPreview | null
  hasIngredients: boolean
}

export default function RecipeNutritionPreview({ nutrition, hasIngredients }: Props) {
  if (!nutrition && !hasIngredients) return null

  return (
    <section>
      <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
        <h2 className={SECTION_TITLE}>Nutrition</h2>
        <span className={FACTS}>per serving</span>
      </div>

      {nutrition ? (
        <>
          <dl className="flex justify-between">
            {[
              ['cal', `${nutrition.caloriesPerServing}`],
              ['protein', `${nutrition.proteinGPerServing} g`],
              ['carbs', `${nutrition.carbsGPerServing} g`],
              ['fat', `${nutrition.fatGPerServing} g`],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse gap-1">
                <dt className={FACTS}>{label}</dt>
                <dd className="font-serif text-2xl font-light leading-none text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          {nutrition.skippedIngredients.length > 0 && (
            <p className="mt-4 font-facts text-sm font-light leading-relaxed text-muted-foreground">
              Doesn&apos;t include {nutrition.skippedIngredients.join(', ').toLowerCase()}.
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Set an amount for at least one ingredient to see nutrition.</p>
      )}
    </section>
  )
}
