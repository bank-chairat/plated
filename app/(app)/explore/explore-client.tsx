'use client'

import { useEffect, useMemo, useState } from 'react'
import { Search, ArrowLeft, Zap, Heart, CalendarDays, Soup, Leaf, Recycle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { computeMatchPercent, getIngredientOwnership } from '@/lib/match'
import RecipeSwipeDeck from '@/components/recipe-swipe-deck'

const categories = [
  { tag: 'weeknight', label: 'Quick weeknight', description: 'On the table in 30', icon: Zap },
  { tag: 'date-night', label: 'Date night', description: 'Worth the extra effort', icon: Heart },
  { tag: 'meal-prep', label: 'Meal prep Sunday', description: 'Cook once, eat all week', icon: CalendarDays },
  { tag: 'comfort-food', label: 'Comfort food', description: 'Cozy and familiar', icon: Soup },
  { tag: 'vegetarian', label: 'Vegetarian', description: 'No meat, no compromise', icon: Leaf },
  { tag: 'use-up-produce', label: 'Use up your fridge', description: 'Rescue what you already have', icon: Recycle },
]

// Lightweight shape used just for the category tiles/counts on the
// landing screen — see page.tsx for why this is intentionally small.
type LightRecipe = { id: string; tags: string[] }

// Full shape needed by the swipe deck, fetched on demand per category.
type FullRecipe = {
  id: string
  title: string
  image: string
  time_minutes: number
  difficulty: string
  appliances: string[]
  tags: string[]
  ingredients: { name: string; amount: string }[]
  ownership: boolean[]
  steps: string[]
  images: string[]
  pairings: { type: 'Side' | 'Drink' | 'Music'; label: string }[]
  match_percent: number
  isOwner: boolean
  reviews: any[]
  myReview: any
  authorNote: any
  author: { id: string; name: string; level: string; image: string | null }
}

type Props = {
  recipes: LightRecipe[]
  userId: string
  tokens: number
  isPremium: boolean
  unlockedIds: string[]
  lockedSavedCount: number
}

export default function ExploreClient({ recipes, userId, tokens, isPremium, unlockedIds, lockedSavedCount }: Props) {
  const [query, setQuery] = useState('')
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [fullRecipes, setFullRecipes] = useState<FullRecipe[]>([])
  const [loadingCategory, setLoadingCategory] = useState(false)
  const [existingGroceryNames, setExistingGroceryNames] = useState<string[]>([])

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.label.toLowerCase().includes(query.trim().toLowerCase())),
    [query],
  )

  const activeCategory = categories.find((c) => c.tag === activeTag)

  // Fetches full recipe data only for the specific recipes in this
  // category — not the whole table — the moment someone actually opens
  // it, rather than upfront for every recipe in the app.
  useEffect(() => {
    if (!activeTag) return
    const matchingIds = recipes.filter((r) => r.tags.includes(activeTag)).map((r) => r.id)
    if (matchingIds.length === 0) {
      setFullRecipes([])
      return
    }

    let cancelled = false
    setLoadingCategory(true)

    async function load() {
      const supabase = createClient()
      const [{ data: recipeRows }, { data: pantryItems }, { data: groceryRows }] = await Promise.all([
        supabase.from('recipes').select('*').in('id', matchingIds),
        supabase.from('pantry_items').select('name').eq('user_id', userId),
        supabase.from('grocery_list').select('name').eq('user_id', userId),
      ])
      if (cancelled) return

      const authorIds = [...new Set((recipeRows ?? []).map((r) => r.user_id))]
      const { data: authors } = authorIds.length
        ? await supabase.from('profiles').select('id, name, handle, level, image').in('id', authorIds)
        : { data: [] }
      if (cancelled) return

      const authorMap = Object.fromEntries((authors ?? []).map((a) => [a.id, a]))
      const enriched = (recipeRows ?? []).map((r) => ({
        ...r,
        match_percent: computeMatchPercent(r.ingredients ?? [], pantryItems ?? []),
        ownership: getIngredientOwnership(r.ingredients ?? [], pantryItems ?? []),
        images: r.images ?? [],
        pairings: r.pairings ?? [],
        isOwner: false,
        reviews: [],
        myReview: null,
        authorNote: null,
        author: authorMap[r.user_id] ?? { id: r.user_id, name: 'Unknown', handle: null, level: '', image: null },
      })) as FullRecipe[]

      setFullRecipes(enriched)
      setExistingGroceryNames((groceryRows ?? []).map((g) => g.name))
      setLoadingCategory(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [activeTag, recipes, userId])

  if (activeTag && activeCategory) {
    return (
      <div className="flex flex-col min-h-full px-4 pt-6">
        <button
          onClick={() => setActiveTag(null)}
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground mb-4"
        >
          <ArrowLeft size={16} />
          All categories
        </button>
        <div className="flex items-center gap-2.5 mb-1">
          <activeCategory.icon size={20} className="text-primary" />
          <h1 className="text-xl font-semibold text-foreground">{activeCategory.label}</h1>
        </div>
        <p className="text-sm text-muted-foreground mb-5">{activeCategory.description}</p>
        {loadingCategory ? (
          <div className="flex-1 flex items-center justify-center py-16">
            <div className="size-8 rounded-full border-2 border-border border-t-primary animate-spin" />
          </div>
        ) : (
          <>
            <RecipeSwipeDeck
              recipes={fullRecipes}
              userId={userId}
              tokens={tokens}
              isPremium={isPremium}
              unlockedIds={unlockedIds}
              lockedSavedCount={lockedSavedCount}
              existingGroceryNames={existingGroceryNames}
              emptyTitle="No recipes here yet"
              emptyDescription="Check back soon, or browse another category."
              resetLabel="Start over"
            />
            <p className="text-center text-xs text-muted-foreground mt-4">
              Swipe or tap to browse the next recipe
            </p>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-full px-4 pt-6">
      <header className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Explore</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Find recipes for the moment you&apos;re in</p>
      </header>

      <div className="relative mb-5">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search categories"
          className="w-full rounded-xl border border-border bg-card pl-9 pr-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {filteredCategories.map((category) => {
          const Icon = category.icon
          const count = recipes.filter((r) => r.tags.includes(category.tag)).length
          return (
            <button
              key={category.tag}
              onClick={() => setActiveTag(category.tag)}
              className="flex flex-col items-start gap-2.5 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:bg-secondary"
            >
              <span className="flex items-center justify-center size-9 rounded-full bg-accent">
                <Icon size={18} className="text-primary" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-foreground">{category.label}</span>
                <span className="block text-xs text-muted-foreground mt-0.5">{category.description}</span>
              </span>
              <span className="text-xs font-medium text-primary">
                {count} recipe{count === 1 ? '' : 's'}
              </span>
            </button>
          )
        })}
      </div>

      {filteredCategories.length === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-16">
          <p className="font-semibold text-foreground">No categories match &quot;{query}&quot;</p>
          <p className="text-sm text-muted-foreground">Try a different search</p>
        </div>
      )}
    </div>
  )
}
