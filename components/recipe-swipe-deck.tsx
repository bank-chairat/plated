'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import { motion, AnimatePresence, useMotionValue, useTransform, animate, type PanInfo } from 'framer-motion'
import { Undo2, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Settings2, ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { hoursUntilReset, DAILY_LIMITS } from '@/lib/tokens'
// import RecipeIngredientsList from '@/components/recipe-ingredients-list'
import ScalableRecipeIngredients from '@/components/scalable-recipe-ingredients'
import RecipePhotoGallery from '@/components/recipe-photo-gallery'
import RecipeInstructionsList from '@/components/recipe-instructions-list'
import RecipePairingsList, { type Pairing } from '@/components/recipe-pairings-list'
import { LockedIngredientsSkeleton, LockedInstructionsSkeleton } from '@/components/recipe-locked-skeleton'
import BobbingDots from '@/components/bobbing-dots'
import type { PinnedReview } from '@/components/recipe-image-review-tags'
import FilterSentence, { type FilterWord } from '@/components/filter-sentence'
import EmptyPlate, { PLATE_BOX } from '@/components/empty-plate'
import TableSetting from '@/components/table-setting'
import RecipeTips from '@/components/recipe-tips'
import RecipeNutritionPreview from '@/components/recipe-form/recipe-nutrition-preview'
import { appliancesNeeded, FACTS, FullPhoto, ICON_BUTTON, IconOverPlate, PlateShade, SaveIcon, UnlockBar, usePlateIsLight, useTitleBar } from '@/components/recipe-parts'
import RecipeSheetContent from '@/components/recipe-sheet-content'
import BottomSheet from '@/components/bottom-sheet'
import TiltModal from '@/components/tilt-modal'
import { FoodStickerDecorationsBack, FoodStickerDecorationsFront } from '@/components/food-sticker-decorations'
import CountdownTimer from '@/components/countdown-timer'
import { getDietaryPreferences, updateDietaryPreferences, type DietaryPreferences } from '@/app/actions/dietary'
import { passesNutritionFilters } from '@/lib/nutrition-thresholds'
import { passesDietaryFilters } from '@/lib/dietary-tags'
import { rankRecipes, type SoftFilters } from '@/lib/recipe-ranking'
import ProfileTriggerButton from '@/components/profile-trigger-button'

import { passesIngredientFilters } from '@/lib/ingredient-filters'
import IngredientRecipeFilter from '@/components/ingredient-recipe-filter'
import DiscoverIngredientPickerSheet from '@/components/discover-ingredient-picker-sheet'

import {
  INGREDIENT_FILTER_PRESETS,
  type IngredientFilterPreset,
} from '@/lib/ingredient-filter-presets'

const plateShape = (r: { plate_image?: string | null }) => (r.plate_image ? 'rounded-full' : 'rounded-[2.5rem]')
// Where it goes when the recipe opens: up against the top edge, half off the screen.
const PLATE_OPEN = { left: '-3.5cqw', top: '-40cqw', width: '107cqw', aspectRatio: '1' } as const
const PLATE_OPEN_HEIGHT = '67cqw' // how much of it stays on screen
const PLATE_MOVE = 'left 380ms cubic-bezier(.3,0,.1,1), top 380ms cubic-bezier(.3,0,.1,1), width 380ms cubic-bezier(.3,0,.1,1)'

/** "4 of 6 at home": how many of the ingredients are already in the pantry. */
function HaveCount({ recipe, dots = false }: { recipe: Pick<Recipe, 'ingredients' | 'match_percent'>; dots?: boolean }) {
  const all = recipe.ingredients.length
  const have = Math.round((recipe.match_percent / 100) * all)
  return (
    <span className={`flex items-center gap-2.5 ${FACTS}`}>
      {dots && all <= 8 && (
        <span className="flex gap-1.5" aria-hidden>
          {Array.from({ length: all }, (_, i) => (
            <span key={i} className={`size-2 rounded-full ${i < have ? 'bg-foreground' : 'border border-foreground/50'}`} />
          ))}
        </span>
      )}
      {have} of {all} at home
    </span>
  )
}

type RecipeAuthor = {
  id: string
  name: string
  level: string
  image: string | null
}

/** ["Italian", "Asian"] → "Italian or Asian" */
const joinWords = (list: string[], last: string) =>
  list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} ${last} ${list[list.length - 1]}`

/** A choice under the filter sentence: gray, and underlined like the sentence once picked. */
function ChoiceWord({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span className={`underline decoration-1 underline-offset-[6px] transition-colors duration-200 [text-decoration-skip-ink:none] ${active ? 'text-foreground decoration-foreground' : 'text-muted-foreground decoration-transparent'}`}>
      {children}
    </span>
  )
}

// No icon, circle-with-tick instead of a toggle switch — deliberately
// reads differently from the toggle-switch rows used in Settings and
// onboarding, since this is a quick filter for browsing, not a saved
// account setting, even though it writes to the same underlying data.
// Single-select pill group — for filter types that aren't a plain on/off
// toggle (a time range, a difficulty level, etc). "Any" always means "no
// filter applied," same idea as leaving every toggle off elsewhere.
function ChipGroup({
  options,
  value,
  onChange,
}: {
  options: string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-x-5">
      {options.map((option) => {
        const active = value === option
        return (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            aria-pressed={active}
            className="flex h-11 items-center font-serif text-[1.4rem] font-light"
          >
            <ChoiceWord active={active}>{option}</ChoiceWord>
          </button>
        )
      })}
    </div>
  )
}

// Same pill look as ChipGroup, but each option toggles independently
// instead of being mutually exclusive — for filter groups where more than
// one can apply at once (Vegetarian + Nut-free together, for example).
function MultiChipGroup({
  options,
  values,
  onToggle,
}: {
  options: { key: string; label: string }[]
  values: Record<string, boolean>
  onToggle: (key: string, checked: boolean) => void
}) {
  return (
    <div className="flex flex-wrap gap-x-5">
      {options.map(({ key, label }) => {
        const active = Boolean(values[key])
        return (
          <button
            key={key}
            type="button"
            onClick={() => onToggle(key, !active)}
            aria-pressed={active}
            className="flex h-11 items-center font-serif text-[1.4rem] font-light"
          >
            <ChoiceWord active={active}>{label}</ChoiceWord>
          </button>
        )
      })}
    </div>
  )
}

type Recipe = {
  id: string
  title: string
  image: string
  /** Optional square crop, centred on the dish. Shown as a round plate; without it the photo gets rounded corners. */
  plate_image?: string | null
  images: string[]
  time_minutes: number
  difficulty: string
  appliances: string[]
  tags: string[]
  ingredients: { name: string; amount?: string; quantity?: number; unit?: string }[]
  /** Per-ingredient owned/missing flags, same order as `ingredients`, from the server. */
  ownership: boolean[]
  steps: string[]
  pairings: Pairing[]
  match_percent: number
  author: RecipeAuthor
  isOwner: boolean
  reviews: PinnedReview[]
  myReview: PinnedReview | null
  authorNote: PinnedReview | null
  servings?: number
  calories_per_serving?: number | null
  protein_g_per_serving?: number | null
  carbs_g_per_serving?: number | null
  fat_g_per_serving?: number | null
  nutrition_incomplete?: boolean
  /** One of 'Mild' | 'Medium' | 'Hot', or null/undefined if unset. Cuisine
   * and meal type aren't separate columns — they're entries inside `tags`
   * (e.g. 'italian', 'breakfast'), same keys create-recipe-form.tsx's
   * CUISINE_TAG_OPTIONS/MEAL_TYPE_TAG_OPTIONS already write. */
  spice_level?: string | null
}

type Props = {
  recipes: Recipe[]
  userId: string
  isPremium: boolean
  unlockedIds: string[]
  /** Daily Save/Unlock limits, refreshed server-side (getRefreshedProfile
   * in lib/tokens-server.ts) before this deck ever mounts — this
   * component only reads them, actual consumption happens through the
   * save_recipe/unlock_recipe RPCs. resetAt is null when no cycle is
   * currently in progress (nothing used yet this cycle). */
  savesRemaining: number
  savesResetAt: string | null
  unlocksRemaining: number
  unlocksResetAt: string | null
  /** Shared across every card — the user's grocery list doesn't vary per-recipe. */
  existingGroceryNames: string[]
  /** The logged-in user's own profile photo, for the review bottom sheet's input avatar. */
  currentUserImage?: string | null
  emptyTitle: string
  emptyDescription: string
  resetLabel?: string
  // Defaults to true (Explore's existing behavior, unchanged) — Discover
  // passes false, since it doesn't want the reset button on its exhausted
  // deck state.
  allowReset?: boolean
  // Defaults to true (Discover's behavior) — Explore passes false, since
  // dietary filters don't make sense scoped to a single category tag.
  // Hides the filter icon, the empty state's "Adjust filters" button, and
  // skips fetching dietary_preferences entirely in that context.
  showFilters?: boolean
  // Optional custom header — rendered inside the same fixed-top-bar as
  // the filter button, so it inherits the exact same fade-during-drag
  // behavior for free (tied to matchBadgeOpacity below) instead of being
  // a separately-positioned overlay with no access to that drag state.
  // Used by Explore's category view for its back button + category title.
  headerTitle?: string
  onHeaderBack?: () => void
}

// Recipes reaching this deck are, by construction, never already saved —
// the server excludes anything the user has already saved from the feed.
// So "save" here only ever means "save this new recipe," not a toggle.

const SWIPE_THRESHOLD = 120
const SWIPE_UP_THRESHOLD = 60
const VELOCITY_THRESHOLD = 500

export default function RecipeSwipeDeck({
  recipes,
  userId,
  isPremium,
  unlockedIds,
  savesRemaining,
  savesResetAt,
  unlocksRemaining,
  unlocksResetAt,
  existingGroceryNames,
  currentUserImage = null,
  emptyTitle,
  emptyDescription,
  resetLabel = 'Swipe again',
  allowReset = true,
  showFilters = true,
  headerTitle,
  onHeaderBack,
}: Props) {
  const router = useRouter()
  const [index, setIndex] = useState(0)
  const [localSavesRemaining, setLocalSavesRemaining] = useState(savesRemaining)
  const [localUnlocksRemaining, setLocalUnlocksRemaining] = useState(unlocksRemaining)
  // Which daily limit was just hit, if any — drives the shared modal
  // below. One state instead of two separate booleans, since Save and
  // Unlock hitting their limit are mutually exclusive moments (you only
  // ever tap one button at a time) and the modal content differs only
  // in icon/count/reset-time, not structure.
  const [limitNoticeKind, setLimitNoticeKind] = useState<'save' | 'unlock' | null>(null)
  // Ticks once a second while the limit modal is open, so the countdown
  // inside it actually counts down live instead of showing a static
  // snapshot from the moment it opened.
  const [limitNoticeNow, setLimitNoticeNow] = useState(() => new Date())
  useEffect(() => {
    if (limitNoticeKind === null) return
    const interval = window.setInterval(() => setLimitNoticeNow(new Date()), 1000)
    return () => window.clearInterval(interval)
  }, [limitNoticeKind])
  const [unlocking, setUnlocking] = useState(false)
  // True once this specific card was unlocked via the locked skeleton's
  // bloom (in place, no navigation) — hides the bottom action bar while
  // in Discover, and triggers the "finding" transition on close instead
  // of a plain instant collapse.
  // Distinct from deckSearchDone (which is specifically for "the deck
  // ran out of recipes") — this is a short forced pause between "just
  // finished looking at this unlocked card" and the next one, purely
  // for pacing, even though the next recipe is already available.
  const [unlockError, setUnlockError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterPrefs, setFilterPrefs] = useState<DietaryPreferences | null>(null)
  const [filterLoadError, setFilterLoadError] = useState<string | null>(null)
  const [filterSaveError, setFilterSaveError] = useState<string | null>(null)
  // allergenFilters is a hard-exclude (lib/dietary-tags.ts), same as
  // filterPrefs — both read the tags create-recipe-form.tsx's Dietary &
  // allergens sheet writes onto a recipe. Everything else below this is
  // soft-ranked instead (lib/recipe-ranking.ts): cookingTime/difficulty/
  // spiceLevel/ownedPercent/appliances read real recipe fields directly,
  // cuisine/mealType read the same tags array dietary does, and none of
  // it persists across sessions (unlike filterPrefs, which writes to the
  // real dietary_preferences table) — it's session-only UI state, same
  // as it was before.
  const [allergenFilters, setAllergenFilters] = useState({
    shellfish: false,
    soy: false,
    egg: false,
    peanut: false,
  })
  const [cookingTime, setCookingTime] = useState('Any')
  const [difficulty, setDifficulty] = useState('Any')
  const [spiceLevel, setSpiceLevel] = useState('Any')

  const [includedIngredients, setIncludedIngredients] = useState<string[]>([])
  const [excludedIngredients, setExcludedIngredients] = useState<string[]>([])
  const [ingredientMatchMode, setIngredientMatchMode] =
    useState<'all' | 'any'>('all')

  const [ingredientFilterPreset, setIngredientFilterPreset] =
    useState<IngredientFilterPreset>('none')

  const [
    presetExcludedIngredients,
    setPresetExcludedIngredients,
  ] = useState<string[]>([])

  const [ingredientPickerMode, setIngredientPickerMode] =
    useState<'include' | 'exclude' | null>(null)

  const [ownedPercent, setOwnedPercent] = useState('Any')
  const [nutritionFilters, setNutritionFilters] = useState({
    highProtein: false,
    lowFat: false,
    lowCarb: false,
  })
  const [cuisineFilters, setCuisineFilters] = useState({
    italian: false,
    mexican: false,
    asian: false,
    american: false,
    mediterranean: false,
    indian: false,
  })
  const [mealTypeFilters, setMealTypeFilters] = useState({
    breakfast: false,
    lunch: false,
    dinner: false,
    dessert: false,
    snack: false,
  })
  // Soft-ranked against recipe.appliances (with alias mapping for the
  // couple of option keys that don't match lib/appliance-catalog.ts's
  // canonical names 1:1) — see lib/recipe-ranking.ts.
  const [applianceFilters, setApplianceFilters] = useState({
    oven: false,
    stove: false,
    airFryer: false,
    instantPot: false,
    noCook: false,
  })
  // Two-tier filter sheet: null shows the category menu, a key drills into
  // that one category's own screen — same pattern Airbnb uses once a
  // filter sheet has enough categories that one long flat scroll stops
  // being manageable.
  const [activeFilterCategory, setActiveFilterCategory] = useState<string | null>(null)
  // The deck genuinely does re-filter and re-rank underneath this now
  // (filteredRecipes above), but that happens instantly — this skeleton
  // is still worth keeping deliberately, so a real change to the deck
  // reads as a considered "searching for matches" moment rather than an
  // instant, jarring swap the moment the sheet closes.
  const [searchingMatches, setSearchingMatches] = useState(false)
  // Same idea for the exhausted-deck state — briefly shows "looking for
  // more" before settling on "you're all caught up," rather than jumping
  // straight to the end-of-deck message the instant the last card is gone.
  const [deckSearchDone, setDeckSearchDone] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Loaded eagerly on mount (not gated behind opening the sheet) — this
  // reads/writes the exact same dietary_preferences table used by the
  // Settings > Dietary preferences sheet and onboarding, and the empty
  // state below needs to know whether filters are active even before the
  // sheet has ever been opened this session.
  useEffect(() => {
    if (!showFilters) return
    if (filterPrefs !== null) return

    let cancelled = false
    getDietaryPreferences()
      .then((data) => {
        if (!cancelled) {
          setFilterPrefs(data)
          // Discover used to ignore these four when they were set in Settings.
          setAllergenFilters({ shellfish: data.shellfishFree, soy: data.soyFree, egg: data.eggFree, peanut: data.peanutFree })
        }
      })
      .catch(() => {
        if (!cancelled) setFilterLoadError('Could not load your filters.')
      })
    return () => {
      cancelled = true
    }
  }, [filterPrefs])

  function handleFilterToggle(key: keyof DietaryPreferences, checked: boolean) {
    if (!filterPrefs) return

    const previous = filterPrefs
    const next = { ...filterPrefs, [key]: checked }

    setFilterPrefs(next)
    setFilterSaveError(null)

    updateDietaryPreferences(next).catch(() => {
      setFilterPrefs(previous)
      setFilterSaveError('Could not save that change. Please try again.')
    })
  }

  function openFilters() {
    const swiped = filteredRecipes.slice(0, index).map((r) => r.id)
    // Nothing left: let the words sort everything again.
    setDealt((prev) => (index >= filteredRecipes.length ? new Set() : new Set([...prev, ...swiped])))
    setIndex(0)
    setFilterOpen(true)
  }

  function handleFilterClose() {
    setFilterOpen(false)
    setActiveFilterCategory(null)
    setIngredientPickerMode(null)
    setSearchingMatches(true)
    window.setTimeout(() => setSearchingMatches(false), 1500)

    // If the deck's already exhausted, we're in the early-return empty
    // state, which never renders the searchingMatches overlay above (that
    // only exists in the main return, once there's an actual card). Reuse
    // that branch's own "Looking for more recipes" phase instead, so
    // closing the sheet from there is visibly doing something too.
    if (!recipe) {
      setDeckSearchDone(false)
      window.setTimeout(() => setDeckSearchDone(true), 1500)
    }
  }

  function handleIngredientFilterSelect(ingredient: string) {
    if (!isPremium || !ingredientPickerMode) {
      return
    }

    if (ingredientPickerMode === 'include') {
      setExcludedIngredients((current) =>
        current.filter((item) => item !== ingredient),
      )

      setIncludedIngredients((current) =>
        current.includes(ingredient)
          ? current.filter((item) => item !== ingredient)
          : [...current, ingredient],
      )

      return
    }

    setIncludedIngredients((current) =>
      current.filter((item) => item !== ingredient),
    )

    setExcludedIngredients((current) => {
      const isRemoving = current.includes(ingredient)

      if (isRemoving) {
        setPresetExcludedIngredients((presetIngredients) =>
          presetIngredients.filter((item) => item !== ingredient),
        )

        return current.filter((item) => item !== ingredient)
      }

      return [...current, ingredient]
    })
  }

  function handleIngredientPresetChange(
    nextPreset: IngredientFilterPreset,
  ) {
    if (!isPremium) {
      handleFilterClose()
      router.push(`/profile/${userId}?openSubscription=1`)
      return
    }

    const nextPresetIngredients =
      INGREDIENT_FILTER_PRESETS[nextPreset].excludedIngredients

    setExcludedIngredients((current) => {
      const withoutPreviousPreset = current.filter(
        (ingredient) =>
          !presetExcludedIngredients.includes(ingredient),
      )

      return [
        ...new Set([
          ...withoutPreviousPreset,
          ...nextPresetIngredients,
        ]),
      ]
    })

    setPresetExcludedIngredients(nextPresetIngredients)
    setIngredientFilterPreset(nextPreset)
  }

  function handleResetAllFilters() {
    if (filterPrefs) {
      const cleared = {
        vegetarian: false,
        vegan: false,
        glutenFree: false,
        dairyFree: false,
        nutFree: false,
      }
      setFilterPrefs(cleared)
      setFilterSaveError(null)
      updateDietaryPreferences(cleared).catch(() => {
        setFilterSaveError('Could not save that change. Please try again.')
      })
    }
    setAllergenFilters({ shellfish: false, soy: false, egg: false, peanut: false })
    setCookingTime('Any')
    setDifficulty('Any')
    setSpiceLevel('Any')
    setOwnedPercent('Any')
    setNutritionFilters({
      highProtein: false,
      lowFat: false,
      lowCarb: false,
    })
    setCuisineFilters({
      italian: false,
      mexican: false,
      asian: false,
      american: false,
      mediterranean: false,
      indian: false,
    })
    setMealTypeFilters({ breakfast: false, lunch: false, dinner: false, dessert: false, snack: false })
    setApplianceFilters({ oven: false, stove: false, airFryer: false, instantPot: false, noCook: false })

    setIncludedIngredients([])
    setExcludedIngredients([])
    setIngredientMatchMode('all')
    setIngredientPickerMode(null)

    setIngredientFilterPreset('none')
    setPresetExcludedIngredients([])
  }

  // Tracks whether the last thing that happened was a "go back" — used to
  // only allow going back one recipe at a time, rather than repeatedly.
  // Resets the moment you move forward again (pass/save), so back becomes
  // available again for the *new* current recipe.
  const [justWentBack, setJustWentBack] = useState(false)

  // The floating bottom nav lives at z-50 above this page, so the expanded
  // card can't simply paint over it. Instead, flag the body while expanded
  // and the nav slides itself out of the way (see components/bottom-nav.tsx).
  useEffect(() => {
    if (expanded) document.body.setAttribute('data-card-expanded', '')
    else document.body.removeAttribute('data-card-expanded')
    return () => document.body.removeAttribute('data-card-expanded')
  }, [expanded])

  // Reset the expanded view's scroll when it closes or the recipe changes,
  // so the next expand always starts from the top of the photo.
  const scrollRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const plateRef = useRef<HTMLDivElement>(null)
  const plateY = useMotionValue(0) // the plate scrolls away with the page
  const bar = useTitleBar(titleRef, expanded) // the small title bar, once the big title is gone
  const [savedHere, setSavedHere] = useState<Set<string>>(new Set())
  const [photoOpen, setPhotoOpen] = useState(false)
  const [pairedRecipeId, setPairedRecipeId] = useState<string | null>(null)
  useEffect(() => {
    if (expanded) return
    animate(plateY, 0, { duration: 0.38, ease: [0.3, 0, 0.1, 1] })
    // After the page has faded out, so it doesn't jump on the way.
    const timeout = window.setTimeout(() => scrollRef.current?.scrollTo({ top: 0 }), 260)
    return () => window.clearTimeout(timeout)
  }, [expanded, index, plateY])

  // Merged with the server-provided unlockedIds — an in-place unlock
  // (from the locked skeleton's bloom) needs hasFullAccess to flip true
  // immediately, without waiting for a fresh page load to re-fetch
  // unlockedIds from the server.
  const [locallyUnlockedIds, setLocallyUnlockedIds] = useState<Set<string>>(new Set())
  const unlockedSet = useMemo(() => {
    const merged = new Set(unlockedIds)
    locallyUnlockedIds.forEach((id) => merged.add(id))
    return merged
  }, [unlockedIds, locallyUnlockedIds])

  // Drag physics — x drives rotation, opacity, and the LIKE/NOPE stamps.
  const x = useMotionValue(0)
  // Fades out almost as soon as a drag starts, so the match badge doesn't
  // sit on top of the card while you're actively deciding pass/save.
  const matchBadgeOpacity = useTransform(x, [-60, 0, 60], [0, 1, 0])
  // The plate rolls a little as it leaves, and the next one slides in from the side to take its place.
  const plateRoll = useTransform(x, [-600, 600], [-70, 70])
  const wordsX = useTransform(x, (v) => -v) // words stay put while only the plate moves
  const wordsOpacity = useTransform(x, [-140, 0, 140], [0, 1, 0])
  const passOpacity = useTransform(x, [-110, 0, 110], [1, 0.62, 0.15])
  const saveOpacity = useTransform(x, [-110, 0, 110], [0.15, 0.62, 1])
  // Only an edge of the next plate shows, however small the plate is.
  const nextX = useTransform(x, (v) => `calc(max(88%, 80cqw) * ${1 - Math.min(Math.abs(v) / 420, 1)})`)
  const nextScale = useTransform(x, [-420, 0, 420], [1, 0.84, 1])
  const dragged = useRef(false)
  // Back to the middle in the same frame the next recipe appears, so the old one never flashes.
  useLayoutEffect(() => { x.set(0) }, [index, x])
  // All three nutrition filters here have real underlying data (protein,
  // fat, carbs) — Low sugar/High fiber were removed from the sheet
  // entirely rather than kept as cosmetic chips, since sugar/fiber were
  // never collected at all. A recipe with no nutrition data yet is
  // excluded whenever any of these three is active, rather than shown as
  // if it qualified.
  //
  // Dietary & allergens is excluded the same way (lib/dietary-tags.ts) —
  // both are safety/preference restrictions, not "nice to have," so a
  // non-match is removed from the deck outright rather than just ranked
  // lower.
  //
  // Everything else (cooking time, difficulty, spice level, rating,
  // ingredients-owned, cuisine, meal type, appliances) is soft-ranked
  // instead via lib/recipe-ranking.ts — a recipe matching fewer of those
  // just sinks lower in the deck, it's never removed. When nothing's
  // active there, that same ranking falls through to sorting by
  // ingredient match, then rating, then original order — see that
  // file's module comment for the full cascade.
  const softFilters: SoftFilters = useMemo(
    () => ({
      cookingTime: cookingTime as SoftFilters['cookingTime'],
      difficulty: difficulty as SoftFilters['difficulty'],
      spiceLevel: spiceLevel as SoftFilters['spiceLevel'],
      minRating: 0, // recipes have tips now, not scores
      ownedPercent: ownedPercent as SoftFilters['ownedPercent'],
      cuisine: cuisineFilters,
      mealType: mealTypeFilters,
      appliances: applianceFilters,
    }),
    [cookingTime, difficulty, spiceLevel, ownedPercent, cuisineFilters, mealTypeFilters, applianceFilters],
  )

  // Already swiped before the filters were last opened, so choosing words only sorts what's left.
  const [dealt, setDealt] = useState<Set<string>>(new Set())
  const fitting = useMemo(() => {
    const hardFiltered = recipes.filter((recipe) => {
      const passesExistingFilters =
        passesNutritionFilters(recipe, nutritionFilters) &&
        passesDietaryFilters(
          recipe,
          filterPrefs,
          allergenFilters,
        )

      if (!passesExistingFilters) {
        return false
      }

      if (!isPremium) {
        return true
      }

      return passesIngredientFilters(recipe.ingredients, {
        includedIngredients,
        excludedIngredients,
        matchMode: ingredientMatchMode,
      })
    })

    return rankRecipes(hardFiltered, softFilters)
  }, [
    recipes,
    nutritionFilters,
    filterPrefs,
    allergenFilters,
    softFilters,
    isPremium,
    includedIngredients,
    excludedIngredients,
    ingredientMatchMode,
  ])
  const filteredRecipes = useMemo(() => fitting.filter((recipe) => !dealt.has(recipe.id)), [fitting, dealt])

  useEffect(() => {
    setIndex(0)
    setExpanded(false)
    setJustWentBack(false)
    x.set(0)
  }, [
    includedIngredients,
    excludedIngredients,
    ingredientMatchMode,
    x,
  ])

  // A few dishes to pass through the empty plate while finding
  const passingDishes = recipes.filter((r) => r.plate_image).slice(-4).map((r) => r.plate_image as string)

  const recipe = filteredRecipes[index]
  const plateIsLight = usePlateIsLight(plateRef, recipe?.id)
  const nextRecipe = filteredRecipes[index + 1]

  // Resets whenever there's a real card again (e.g. after a manual reset
  // elsewhere), so running out a second time re-triggers the searching
  // moment instead of skipping straight to "caught up." Also covers a
  // fresh page load with zero recipes from the start (recipes.length===0
  // makes `recipe` undefined too) — landing on an empty feed after
  // navigating back should show the same "looking" phase, not skip it.
  useEffect(() => {
    if (recipe) {
      setDeckSearchDone(false)
      return
    }
    const timeout = window.setTimeout(() => setDeckSearchDone(true), 1500)
    return () => window.clearTimeout(timeout)
  }, [recipe, filteredRecipes.length])

  const canOpenRecipe = (r: Recipe) => unlockedSet.has(r.id) || localUnlocksRemaining > 0
  // Locked by default for everyone, including premium accounts — premium
  // doesn't grant automatic full access here anymore. Unlocking (premium
  // or otherwise) is a separate feature, not yet built. Only an
  // individually-unlocked recipe bypasses the lock.
  const hasFullAccess = (r: Recipe) => unlockedSet.has(r.id)
  const canGoBack = isPremium && index > 0 && !justWentBack

  function canSave(r: Recipe) {
    // Every save counts against the daily cap now, even for a recipe
    // that's already unlocked — no more free pass for those (reversed
    // from the earlier rule that only locked saves were scarce).
    return localSavesRemaining > 0
  }

  // Animates the card off-screen (matching whichever direction triggered
  // it — drag or button tap), then advances to the next recipe.
  function flyOut(direction: 'left' | 'right') {
    const target = direction === 'left' ? -600 : 600
    // Collapse back to the compact card first, synchronously — sliding
    // the full expanded view (ingredients/nutrition/pairings/photos/
    // instructions/action bar all at once) reads as disjointed, several
    // sections visibly animating on their own timers instead of one
    // clean single-card swipe. Snapping to collapsed before the slide
    // starts means there's only ever one thing moving.
    setExpanded(false)
    animate(x, target, { duration: 0.4, ease: 'easeOut' }).then(() => {
      setIndex((i) => i + 1)
      setLimitNoticeKind(null)
      setUnlockError(null)
      setJustWentBack(false)
    })
  }

  function handleDragEnd(_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    const isVerticalDominant = Math.abs(info.offset.y) > Math.abs(info.offset.x)

    if (isVerticalDominant) {
      if (info.offset.y < -SWIPE_UP_THRESHOLD || info.velocity.y < -VELOCITY_THRESHOLD) {
        setExpanded(true)
      }
      animate(x, 0, { type: 'spring', stiffness: 400, damping: 30 })
      return
    }

    if (info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -VELOCITY_THRESHOLD) {
      handlePass()
    } else if (info.offset.x > SWIPE_THRESHOLD || info.velocity.x > VELOCITY_THRESHOLD) {
      handleSave()
    } else {
      animate(x, 0, { type: 'spring', stiffness: 400, damping: 30 })
    }
  }

  function handleOpenScroll(e: React.UIEvent<HTMLDivElement>) {
    if (!expanded) return
    const { scrollTop } = e.currentTarget
    plateY.set(-scrollTop)
  }

  function handleBack() {
    if (!canGoBack) return
    // Going back is usually "I regret passing on that" — clear its pass
    // record (if any) so it can show up again in a future session
    // instead of staying permanently filtered out. Best-effort/fire-and-
    // forget, same pattern as handlePass: harmless no-op if it was never
    // passed (e.g. you're returning to something you'd saved instead).
    const returningToRecipe = filteredRecipes[index - 1]
    if (returningToRecipe) {
      const supabase = createClient()
      supabase
        .from('recipe_passes')
        .delete()
        .eq('user_id', userId)
        .eq('recipe_id', returningToRecipe.id)
        .then(({ error }) => {
          if (error) console.error('Failed to clear recipe pass:', error)
        })
    }
    x.set(0)
    setExpanded(false)
    setIndex((i) => Math.max(0, i - 1))
    setLimitNoticeKind(null)
    setUnlockError(null)
    setJustWentBack(true)
  }

  function handlePass() {
    // Best-effort, fire-and-forget — shouldn't block or delay the swipe
    // animation itself. Upsert (not insert) since re-passing the same
    // recipe in a later session is harmless and shouldn't error.
    if (recipe) {
      const supabase = createClient()
      supabase
        .from('recipe_passes')
        .upsert({ user_id: userId, recipe_id: recipe.id })
        .then(({ error }) => {
          if (error) console.error('Failed to record recipe pass:', error)
        })
    }
    flyOut('left')
  }

  // True once it's saved. Shows the "out of saves" notice when that's why it isn't.
  async function performSave(): Promise<boolean> {
    if (!recipe) return false

    if (!canSave(recipe)) {
      setLimitNoticeKind('save')
      return false
    }

    const supabase = createClient()
    // save_recipe enforces the daily cap server-side (016-daily-limits.sql)
    // rather than trusting the client-side canSave check alone — that
    // check is just for instant UI feedback, not the actual limit.
    const { data, error } = await supabase.rpc('save_recipe', { p_recipe_id: recipe.id })
    if (!error && data?.success) {
      if (!data.already_saved) {
        setLocalSavesRemaining((n) => Math.max(0, n - 1))
      }
      // Reward the recipe's author with a token for a first-time save.
      // Runs through a secure database function since a client can't be
      // trusted to write to another user's profile directly.
      await supabase.rpc('award_save_token', { p_recipe_id: recipe.id })
      return true
    }
    if (data?.error === 'save_limit') setLimitNoticeKind('save')
    return false
  }

  async function handleSave() {
    if (await performSave()) flyOut('right')
    else animate(x, 0, { type: 'spring', stiffness: 400, damping: 30 })
  }

  // Saving from the open recipe keeps you on it. Tapping again takes it back out.
  async function handleSaveOpen() {
    if (!recipe) return
    if (savedHere.has(recipe.id)) {
      const { error } = await createClient().from('saved_recipes').delete().eq('user_id', userId).eq('recipe_id', recipe.id)
      if (error) return
      setSavedHere((prev) => new Set([...prev].filter((id) => id !== recipe.id)))
    } else if (await performSave()) {
      setSavedHere((prev) => new Set(prev).add(recipe.id))
    }
  }

  // A recipe saved while open is dealt with, so once it closes its plate slides off to the saved side.
  useEffect(() => {
    if (expanded || !recipe || !savedHere.has(recipe.id)) return
    const timeout = window.setTimeout(() => flyOut('right'), 520)
    return () => window.clearTimeout(timeout)
    // Only when it closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded])

  // Unlocks the recipe (spending a token if needed, via the secure
  // unlock_recipe RPC), saves it, then takes the user straight to it.
  // Shared by both unlock entry points below — the actual RPC call and
  // error handling are identical either way, only what happens *after*
  // a successful unlock differs (swipe away vs. reveal in place).
  async function performUnlock(): Promise<boolean> {
    if (!recipe) return false
    const supabase = createClient()
    if (unlockedSet.has(recipe.id)) return true

    const { data, error: rpcError } = await supabase.rpc('unlock_recipe', { p_recipe_id: recipe.id })
    if (rpcError) {
      console.error('Failed to unlock recipe:', rpcError)
      setUnlockError('Could not unlock this recipe. Please try again.')
      return false
    }
    if (data && data.success === false) {
      setUnlockError(
        unlocksResetAt
          ? `You're out of unlocks. More in about ${hoursUntilReset(unlocksResetAt)}h.`
          : "You're out of unlocks. Check back soon for more.",
      )
      return false
    }
    if (!data?.already_unlocked) setLocalUnlocksRemaining((n) => Math.max(0, n - 1))
    setLocallyUnlockedIds((prev) => new Set(prev).add(recipe.id))
    return true
  }

  // Shows the ingredients and steps right here, without leaving the recipe.
  async function handleUnlockInPlace() {
    if (!recipe) return
    if (!canOpenRecipe(recipe)) {
      setLimitNoticeKind('unlock')
      return
    }
    setUnlocking(true)
    setUnlockError(null)

    await performUnlock()
    setUnlocking(false)
  }

  function handleCloseExpanded() {
    setPhotoOpen(false)
    setExpanded(false)
  }

  // Discover remembers what was passed, so forget that first, then deal again.
  async function handleSwipeAgain() {
    setDeckSearchDone(false)
    const { error } = await createClient().from('recipe_passes').delete().eq('user_id', userId)
    if (error) console.error('Failed to clear recipe passes:', error)
    router.refresh()
    window.setTimeout(() => {
      handleReset()
      setDeckSearchDone(true)
    }, 1500)
  }

  function handleReset() {
    setDealt(new Set())
    x.set(0)
    setExpanded(false)
    setIndex(0)
    setLimitNoticeKind(null)
    setUnlockError(null)
    setJustWentBack(false)

    // If resetting the index still leaves nothing to show (recipes is
    // genuinely empty, not just "index moved past the end"), re-run the
    // same "searching" moment used elsewhere rather than snapping straight
    // back to "No more matches" — same perceived-effort reasoning as
    // handleFilterClose, even though nothing new will actually turn up.
    if (fitting.length === 0) {
      setDeckSearchDone(false)
      window.setTimeout(() => setDeckSearchDone(true), 1500)
    }
  }

  // Static (non-fading) version of the header, for the empty-state early
  // returns below — there's no card/drag happening there for a fade to
  // tie to anyway. The main return further down has its own fade-tied
  // copy inside the fixed-top-bar, which inherits the swipe-fade behavior
  // for free since it shares that bar with the filter button.
  const headerOverlay =
    !onHeaderBack && !headerTitle ? null : (
      <div className="absolute inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-30 pointer-events-none">
        {onHeaderBack && (
          <button
            type="button"
            onClick={onHeaderBack}
            aria-label="Back"
            className={`absolute left-3 top-0 ${ICON_BUTTON}`}
          >
            <ArrowLeft size={21} />
          </button>
        )}
        {headerTitle && (
          <h1 className="text-center text-sm text-foreground pt-3">{headerTitle}</h1>
        )}
      </div>
    )

  const on = (values: Record<string, unknown> | null) => Object.values(values ?? {}).some((value) => value === true)
  const filtersOn =
    [cookingTime, difficulty, spiceLevel, ownedPercent].some((value) => value !== 'Any') ||
    [filterPrefs, allergenFilters, nutritionFilters, cuisineFilters, mealTypeFilters, applianceFilters].some((group) => on(group as Record<string, unknown> | null)) ||
    includedIngredients.length + excludedIngredients.length > 0

  const filterSheet = !showFilters ? null : (
    <BottomSheet
      open={filterOpen}
      onClose={handleFilterClose}
      fullHeight
      contentClassName="px-6"
      footer={
        <div className="flex gap-2 px-2 pb-2">
          {filtersOn && (
            <button
              type="button"
              onClick={() => {
                setActiveFilterCategory(null)
                handleResetAllFilters()
              }}
              className="flex h-13 flex-1 items-center justify-center rounded-full border border-border text-[15px] text-foreground"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={handleFilterClose}
            className="flex h-13 flex-1 items-center justify-center rounded-full bg-foreground text-[15px] text-background"
          >
            Show me
          </button>
        </div>
      }
    >
      {filterPrefs === null ? (
        <div className="pt-4 animate-pulse">
          {['w-full', 'w-11/12', 'w-full', 'w-10/12', 'w-1/2'].map((width, i) => (
            <span key={i} className={`mb-5 block h-6 rounded-full bg-secondary ${width}`} />
          ))}
          {filterLoadError && (
            <p className="px-4 pt-2 text-sm text-destructive">{filterLoadError}</p>
          )}
        </div>
      ) : (
        (() => {
          const dietaryValues = { ...filterPrefs, ...allergenFilters }
          // The chosen options of a group, in words
          const said = (labels: Record<string, string>, values: Record<string, boolean>, last: string) =>
            joinWords(Object.keys(labels).filter((key) => values[key]).map((key) => labels[key]), last)

          const meals = said({ breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner', dessert: 'dessert', snack: 'snack' }, mealTypeFilters, 'or')
          const cuisines = said({ italian: 'Italy', mexican: 'Mexico', asian: 'Asia', american: 'America', mediterranean: 'the Mediterranean', indian: 'India' }, cuisineFilters, 'or')
          const diets = said({ vegetarian: 'vegetarian', vegan: 'vegan', glutenFree: 'gluten-free', dairyFree: 'dairy-free', nutFree: 'nut-free', shellfish: 'shellfish-free', soy: 'soy-free', egg: 'egg-free', peanut: 'peanut-free' }, dietaryValues, 'and')
          const nutrition = said({ highProtein: 'high protein', lowFat: 'low fat', lowCarb: 'low carb' }, nutritionFilters, 'and')
          const cookers = said({ oven: 'the oven', stove: 'the stove', airFryer: 'the air fryer', instantPot: 'the Instant Pot', noCook: 'no heat' }, applianceFilters, 'or')
          const wanted = [
            joinWords(includedIngredients.map((name) => name.toLowerCase()), ingredientMatchMode === 'any' ? 'or' : 'and'),
            excludedIngredients.length > 0 ? `no ${joinWords(excludedIngredients.map((name) => name.toLowerCase()), 'or')}` : '',
          ].filter(Boolean).join(', ')

          const word = (text: string, otherwise: string) => ({ text: text || otherwise, chosen: Boolean(text) })

          const words: Record<string, FilterWord> = Object.fromEntries(([
              {
                key: 'dietary',
                ...word(diets && diets[0].toUpperCase() + diets.slice(1), 'Any diet'),
                content: (
                  <MultiChipGroup
                    options={[
                      { key: 'vegetarian', label: 'Vegetarian' },
                      { key: 'vegan', label: 'Vegan' },
                      { key: 'glutenFree', label: 'Gluten-free' },
                      { key: 'dairyFree', label: 'Dairy-free' },
                      { key: 'nutFree', label: 'Nut-free' },
                      { key: 'shellfish', label: 'Shellfish-free' },
                      { key: 'soy', label: 'Soy-free' },
                      { key: 'egg', label: 'Egg-free' },
                      { key: 'peanut', label: 'Peanut-free' },
                    ]}
                    values={dietaryValues}
                    onToggle={(key, checked) => {
                      // Same dual-write as before — dietary keys go to the
                      // real saved table, allergen keys stay local-only.
                      if (key in allergenFilters) {
                        setAllergenFilters((c) => ({ ...c, [key]: checked }))
                      } else {
                        handleFilterToggle(key as keyof DietaryPreferences, checked)
                      }
                    }}
                  />
                ),
              },
              {
                key: 'ingredients',
                ...word(wanted, 'anything else'),
                content: !isPremium ? (
                  <div>
                    <p className="text-[15px] font-light leading-relaxed text-muted-foreground">
                      With Plated Black you can name an ingredient to cook with, or one to leave out.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        handleFilterClose()
                        router.push(`/profile/${userId}?openSubscription=1`)
                      }}
                      className="ml-auto mt-2 flex h-11 items-center gap-1.5 text-[15px] text-foreground"
                    >
                      See Plated Black
                      <ArrowLeft size={16} strokeWidth={1.5} className="rotate-180" />
                    </button>
                  </div>
                ) : (
                  <IngredientRecipeFilter
                    isPremium={isPremium}
                    preset={ingredientFilterPreset}
                    onPresetChange={handleIngredientPresetChange}
                    includedIngredients={includedIngredients}
                    excludedIngredients={excludedIngredients}
                    matchMode={ingredientMatchMode}
                    onOpenIncludePicker={() =>
                      setIngredientPickerMode('include')
                    }
                    onOpenExcludePicker={() =>
                      setIngredientPickerMode('exclude')
                    }
                    onRemoveIncluded={(ingredient) =>
                      setIncludedIngredients((current) =>
                        current.filter((item) => item !== ingredient),
                      )
                    }
                    onRemoveExcluded={(ingredient) => {
                      setExcludedIngredients((current) =>
                        current.filter((item) => item !== ingredient),
                      )

                      setPresetExcludedIngredients((current) =>
                        current.filter((item) => item !== ingredient),
                      )
                    }}
                    onMatchModeChange={setIngredientMatchMode}
                    onPremiumRequired={() => {
                      handleFilterClose()
                      router.push(`/profile/${userId}?openSubscription=1`)
                    }}
                  />
                ),
              },
              {
                key: 'cookingTime',
                ...word(cookingTime === 'Any' ? '' : { 'Under 30 min': 'under 30 min', '30–60 min': '30 to 60 min', '60+ min': 'over an hour' }[cookingTime] ?? cookingTime, 'any time'),
                content: (
                  <ChipGroup
                    options={['Any', 'Under 30 min', '30–60 min', '60+ min']}
                    value={cookingTime}
                    onChange={setCookingTime}
                  />
                ),
              },
              {
                key: 'difficulty',
                ...word(difficulty === 'Any' ? '' : { Easy: 'an easy', Medium: 'a medium-level', Hard: 'a hard' }[difficulty] ?? difficulty, 'any'),
                content: (
                  <ChipGroup
                    options={['Any', 'Easy', 'Medium', 'Hard']}
                    value={difficulty}
                    onChange={setDifficulty}
                  />
                ),
              },
              {
                key: 'spiceLevel',
                ...word(spiceLevel === 'Any' ? '' : { Mild: 'mild', Medium: 'a little spicy', Hot: 'hot' }[spiceLevel] ?? spiceLevel, 'any spice'),
                content: (
                  <ChipGroup
                    options={['Any', 'Mild', 'Medium', 'Hot']}
                    value={spiceLevel}
                    onChange={setSpiceLevel}
                  />
                ),
              },
              {
                key: 'ownedPercent',
                ...word(ownedPercent === 'Any' ? '' : { '50%+': 'half', '75%+': 'most', '100%': 'all' }[ownedPercent] ?? ownedPercent, 'some'),
                content: (
                  <ChipGroup
                    options={['Any', '50%+', '75%+', '100%']}
                    value={ownedPercent}
                    onChange={setOwnedPercent}
                  />
                ),
              },
              {
                key: 'nutrition',
                ...word(nutrition, 'any nutrition'),
                content: (
                  <MultiChipGroup
                    options={[
                      { key: 'highProtein', label: 'High protein' },
                      { key: 'lowFat', label: 'Low fat' },
                      { key: 'lowCarb', label: 'Low carb' },
                    ]}
                    values={nutritionFilters}
                    onToggle={(key, checked) =>
                      setNutritionFilters((c) => ({ ...c, [key]: checked }))
                    }
                  />
                ),
              },
              {
                key: 'cuisine',
                ...word(cuisines, 'anywhere'),
                content: (
                  <MultiChipGroup
                    options={[
                      { key: 'italian', label: 'Italian' },
                      { key: 'mexican', label: 'Mexican' },
                      { key: 'asian', label: 'Asian' },
                      { key: 'american', label: 'American' },
                      { key: 'mediterranean', label: 'Mediterranean' },
                      { key: 'indian', label: 'Indian' },
                    ]}
                    values={cuisineFilters}
                    onToggle={(key, checked) => setCuisineFilters((c) => ({ ...c, [key]: checked }))}
                  />
                ),
              },
              {
                key: 'mealType',
                ...word(meals, 'meal'),
                content: (
                  <MultiChipGroup
                    options={[
                      { key: 'breakfast', label: 'Breakfast' },
                      { key: 'lunch', label: 'Lunch' },
                      { key: 'dinner', label: 'Dinner' },
                      { key: 'dessert', label: 'Dessert' },
                      { key: 'snack', label: 'Snack' },
                    ]}
                    values={mealTypeFilters}
                    onToggle={(key, checked) => setMealTypeFilters((c) => ({ ...c, [key]: checked }))}
                  />
                ),
              },
              {
                key: 'appliances',
                ...word(cookers, 'anything'),
                content: (
                  <MultiChipGroup
                    options={[
                      { key: 'oven', label: 'Oven' },
                      { key: 'stove', label: 'Stove' },
                      { key: 'airFryer', label: 'Air fryer' },
                      { key: 'instantPot', label: 'Instant Pot' },
                      { key: 'noCook', label: 'No-cook' },
                    ]}
                    values={applianceFilters}
                    onToggle={(key, checked) =>
                      setApplianceFilters((c) => ({ ...c, [key]: checked }))
                    }
                  />
                ),
              },
            ] as FilterWord[]).map((entry) => [entry.key, entry]))

          return (
            <>
              <FilterSentence
                words={words}
                activeKey={activeFilterCategory}
                onActiveChange={setActiveFilterCategory}
                dishes={filteredRecipes.slice(index, index + 5)}
              />
              {filterSaveError && <p className="text-sm text-destructive">{filterSaveError}</p>}
            </>
          )
        })()
      )}
    </BottomSheet>
  )

  const ingredientPickerSheet = !showFilters ? null : (
    <DiscoverIngredientPickerSheet
      mode={ingredientPickerMode}
      includedIngredients={includedIngredients}
      excludedIngredients={excludedIngredients}
      onClose={() => setIngredientPickerMode(null)}
      onSelect={handleIngredientFilterSelect}
    />
  )

  if (!recipe) {
    const nothingFits = showFilters && filtersOn && fitting.length === 0
    return (
      <div className="relative h-dvh overflow-hidden [container-type:inline-size]">
        {deckSearchDone ? (
          <>
            <EmptyPlate
              title={nothingFits ? 'Nothing fits' : emptyTitle}
              description={nothingFits ? 'No dish matches all your filters.' : emptyDescription}
              action={
                nothingFits
                  ? { label: 'Change filters', onClick: openFilters }
                  : onHeaderBack && fitting.length === 0
                    ? { label: 'Try another', onClick: onHeaderBack }
                    : allowReset
                      ? { label: resetLabel, onClick: showFilters ? handleSwipeAgain : handleReset }
                      : undefined
              }
            />
            {showFilters && (
              <button
                type="button"
                onClick={openFilters}
                aria-label="Filters"
                className={`absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-30 ${ICON_BUTTON}`}
              >
                <Settings2 size={22} strokeWidth={1.5} />
              </button>
            )}
          </>
        ) : (
          <TableSetting plateBox={PLATE_BOX} dishes={passingDishes} />
        )}
        {headerOverlay}
        {filterSheet}
        {ingredientPickerSheet}
      </div>
    )
  }


  return (
    <div>
      <div className="relative h-dvh overflow-hidden [container-type:inline-size]">

        {/* The next plate waits at the side and slides in as this one leaves. */}
        {nextRecipe && !expanded && (
          <motion.div
            key={nextRecipe.id}
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0 pointer-events-none"
          >
            <motion.div style={{ x: nextX, scale: nextScale, ...PLATE_BOX }} className={`absolute overflow-hidden ${plateShape(nextRecipe)}`}>
              <Image src={nextRecipe.plate_image || nextRecipe.image} alt="" fill className="object-cover" />
            </motion.div>
          </motion.div>
        )}

        <motion.div
          drag={!expanded}
          // Sideways to pass or save, up to open. Nothing happens downward, so it doesn't move that way.
          dragElastic={{ left: 0.7, right: 0.7, top: 0.35, bottom: 0 }}
          dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
          onDragStart={() => { dragged.current = true }}
          onDragEnd={(e, info) => { window.setTimeout(() => { dragged.current = false }, 60); handleDragEnd(e, info) }}
          style={{ x }}
          className={`relative z-10 h-dvh ${expanded ? 'bg-background overflow-hidden' : 'touch-none cursor-grab active:cursor-grabbing'}`}
        >
          {/* The plate. Opening the recipe slides it up to the top edge. */}
          <motion.div
            ref={plateRef}
            data-light={plateIsLight || undefined}
            role="img"
            aria-label={recipe.title}
            onClick={() => { if (!dragged.current) setExpanded(true) }}
            style={{ y: plateY, rotate: recipe.plate_image && !expanded ? plateRoll : 0, transition: PLATE_MOVE, ...(expanded ? PLATE_OPEN : PLATE_BOX) }}
            className={`absolute overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.14)] ${plateShape(recipe)}`}
          >
            <Image src={recipe.plate_image || recipe.image} alt="" fill className="object-cover pointer-events-none" priority />
            <PlateShade show={expanded && !plateIsLight} />
          </motion.div>

          <AnimatePresence>
            {!expanded && (
              <motion.div
                key="collapsed-content"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.25, delay: 0.1 } }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                style={{ x: wordsX }}
                className="absolute inset-x-0 bottom-0 px-6 pb-[calc(5.75rem+env(safe-area-inset-bottom))]"
              >
                <motion.div style={{ opacity: wordsOpacity }}>
                  <motion.div key={recipe.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
                    <h2 className={`font-serif font-light tracking-tight text-foreground text-balance ${recipe.title.length > 24 ? 'text-[2.1rem] leading-[1.06]' : 'text-[2.5rem] leading-[1.04]'}`}>{recipe.title}</h2>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <ProfileTriggerButton
                        authorId={recipe.author.id}
                        viewerId={userId}
                        stopPropagation
                        ariaLabel="View profile"
                        className="flex min-h-11 min-w-0 items-center gap-2"
                      >
                        <div className="relative size-6 shrink-0 rounded-full overflow-hidden bg-secondary flex items-center justify-center">
                          {recipe.author.image ? (
                            <Image src={recipe.author.image} alt="" fill className="object-cover" />
                          ) : (
                            <span className="text-[10px] text-foreground">{recipe.author.name?.[0]?.toUpperCase()}</span>
                          )}
                        </div>
                        <span className={`truncate ${FACTS}`}>
                          <span className="text-foreground">{recipe.author.name}</span>
                          <span className="ml-2">{recipe.time_minutes} min, {recipe.difficulty.toLowerCase()}</span>
                        </span>
                      </ProfileTriggerButton>
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => { e.stopPropagation(); setExpanded(true) }}
                        aria-label="View ingredients"
                        className="flex min-h-11 shrink-0 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                      >
                        Recipe
                        <ChevronUp size={17} strokeWidth={1.5} />
                      </button>
                    </div>
                  </motion.div>
                </motion.div>

                {/* Say what a swipe does, and work as buttons for anyone who can't swipe */}
                <div className="mt-1 flex items-center justify-between" onPointerDown={(e) => e.stopPropagation()}>
                  <motion.button type="button" style={{ opacity: passOpacity }} onClick={handlePass} aria-label="Not interested" className="-ml-3 flex h-11 items-center gap-1.5 px-3 text-sm text-foreground">
                    <ArrowLeft size={16} strokeWidth={1.5} />
                    pass
                  </motion.button>
                  <motion.button type="button" style={{ opacity: saveOpacity }} onClick={handleSave} aria-label={canSave(recipe) ? 'Save recipe' : 'Save limit reached'} className="-mr-3 flex h-11 items-center gap-1.5 px-3 text-sm text-foreground">
                    save
                    <ArrowLeft size={16} strokeWidth={1.5} className="rotate-180" />
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ——— The opened recipe. A plain page: it scrolls, but no swiping. */}

          {/* Small title bar, once the big title has scrolled away */}
          <div
            ref={bar.barRef}
            aria-hidden
            style={{ opacity: expanded ? bar.solid : 0 }}
            className={`absolute inset-x-0 top-0 z-30 bg-background pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 pl-6 pr-[7.5rem] ${expanded && bar.solid > 0.5 ? '' : 'pointer-events-none'}`}
          >
            <div className="flex h-11 items-center gap-3">
              <span className={`truncate font-serif text-xl font-light text-foreground transition-opacity duration-200 ${bar.past ? 'opacity-100' : 'opacity-0'}`}>{recipe.title}</span>
            </div>
          </div>

          {expanded && (
            <div className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-40 flex">
              {hasFullAccess(recipe) && (
                <SaveIcon plateRef={plateRef} saved={savedHere.has(recipe.id)} canSave={canSave(recipe)} onSave={handleSaveOpen} />
              )}
              <IconOverPlate plateRef={plateRef} onClick={handleCloseExpanded} aria-label="Show less">
                <ChevronDown size={23} strokeWidth={1.5} />
              </IconOverPlate>
            </div>
          )}

          <motion.div
            initial={false}
            animate={expanded ? { opacity: 1, y: 0, visibility: 'visible' } : { opacity: 0, y: 48, transitionEnd: { visibility: 'hidden' } }}
            transition={{ duration: expanded ? 0.38 : 0.2, ease: [0.3, 0, 0.1, 1] }}
            ref={scrollRef}
            onScroll={handleOpenScroll}
            className="absolute inset-0 z-10 select-none overflow-y-auto overscroll-none [scrollbar-width:none]"
            style={{ pointerEvents: expanded ? 'auto' : 'none' }}
          >
            {/* The plate shows through here. Tapping it opens the whole photo. */}
            <button
              type="button"
              onClick={() => { if (!dragged.current) setPhotoOpen(true) }}
              aria-label="See the whole photo"
              className="block w-full"
              style={{ height: PLATE_OPEN_HEIGHT }}
            />

            <div className={`flex flex-col gap-9 px-6 pt-7 ${hasFullAccess(recipe) ? 'pb-14' : 'pb-32'}`}>
              <div>
                <h2 ref={titleRef} className={`font-serif font-light tracking-tight text-foreground text-balance ${recipe.title.length > 24 ? 'text-[2.1rem] leading-[1.06]' : 'text-[2.5rem] leading-[1.04]'}`}>{recipe.title}</h2>
                <div className="mt-2 flex min-h-11 items-center justify-between gap-3">
                  <ProfileTriggerButton
                    authorId={recipe.author.id}
                    viewerId={userId}
                    stopPropagation
                    ariaLabel="View profile"
                    className="flex min-h-11 min-w-0 items-center gap-2"
                  >
                    <div className="relative size-6 shrink-0 rounded-full overflow-hidden bg-secondary flex items-center justify-center">
                      {recipe.author.image ? (
                        <Image src={recipe.author.image} alt="" fill className="object-cover" />
                      ) : (
                        <span className="text-[10px] text-foreground">{recipe.author.name?.[0]?.toUpperCase()}</span>
                      )}
                    </div>
                    <span className={`truncate ${FACTS}`}>
                      <span className="text-foreground">{recipe.author.name}</span>
                      <span className="ml-2">{recipe.time_minutes} min, {recipe.difficulty.toLowerCase()}</span>
                    </span>
                  </ProfileTriggerButton>
                </div>
              </div>

              {hasFullAccess(recipe) ? (
                <ScalableRecipeIngredients
                  recipeId={recipe.id}
                  ingredients={recipe.ingredients}
                  servings={recipe.servings}
                  ownership={recipe.ownership}
                  userId={userId}
                  recipeTitle={recipe.title}
                />
              ) : (
                <LockedIngredientsSkeleton quiet count={recipe.ingredients.length} note={<HaveCount recipe={recipe} />} />
              )}

              {hasFullAccess(recipe) ? (
                <RecipeInstructionsList key={recipe.id} steps={recipe.steps} note={appliancesNeeded(recipe.appliances)} />
              ) : (
                <LockedInstructionsSkeleton
                  quiet
                  count={recipe.steps.length}
                  note={<span className={`text-right ${FACTS}`}>{appliancesNeeded(recipe.appliances)}</span>}
                />
              )}

              {recipe.calories_per_serving != null && (
                <RecipeNutritionPreview
                  hasIngredients
                  nutrition={{
                    caloriesPerServing: recipe.calories_per_serving,
                    proteinGPerServing: recipe.protein_g_per_serving ?? 0,
                    carbsGPerServing: recipe.carbs_g_per_serving ?? 0,
                    fatGPerServing: recipe.fat_g_per_serving ?? 0,
                    skippedIngredients: recipe.nutrition_incomplete ? ['some of the ingredients'] : [],
                  }}
                />
              )}

              {(recipe.pairings ?? []).length > 0 && (
                <RecipePairingsList pairings={recipe.pairings} viewerId={userId} onOpenRecipe={setPairedRecipeId} stopPropagation />
              )}

              {/* The main photo is already at the top, so only the extra ones show here. */}
              <RecipePhotoGallery images={(recipe.images ?? []).filter((image) => image !== recipe.image)} title={recipe.title} />

              {hasFullAccess(recipe) && (
                <RecipeTips
                  key={recipe.id}
                  recipeId={recipe.id}
                  userId={userId}
                  reviews={recipe.reviews}
                  authorNote={recipe.authorNote}
                  currentUserImage={currentUserImage}
                />
              )}
            </div>
          </motion.div>

          <AnimatePresence>
            {expanded && !hasFullAccess(recipe) && (
              <motion.div
                key="unlock"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 24 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none absolute inset-x-0 bottom-0 z-20"
              >
                <UnlockBar saved={savedHere.has(recipe.id)} canSave={canSave(recipe)} onSave={handleSaveOpen} unlocking={unlocking} canUnlock={canOpenRecipe(recipe)} onUnlock={handleUnlockInPlace} />
              </motion.div>
            )}
          </AnimatePresence>

        </motion.div>

        <AnimatePresence>
          {!expanded && (
            <motion.div
              key="fixed-top-bar"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ opacity: matchBadgeOpacity }}
              className="absolute inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-20 pointer-events-none"
            >
              <div className="flex h-11 items-center gap-2 pl-6 pr-3">
                {onHeaderBack ? (
                  <button type="button" onClick={onHeaderBack} aria-label="Back" className={`-ml-3 ${ICON_BUTTON}`}>
                    <ArrowLeft size={21} strokeWidth={1.5} />
                  </button>
                ) : (
                  <HaveCount recipe={recipe} dots />
                )}
                {headerTitle && <h1 className="ml-1 text-sm text-foreground">{headerTitle}</h1>}
                <span className="ml-auto flex items-center">
                  {onHeaderBack && <HaveCount recipe={recipe} />}
                  {canGoBack && (
                    <button type="button" onClick={handleBack} aria-label="Go back to previous recipe" className={ICON_BUTTON}>
                      <Undo2 size={20} strokeWidth={1.5} />
                    </button>
                  )}
                  {showFilters && (
                    <button type="button" onClick={openFilters} aria-label="Filters" className={ICON_BUTTON}>
                      <Settings2 size={22} strokeWidth={1.5} />
                    </button>
                  )}
                </span>
              </div>

              {/* Unlocks-left badge temporarily removed — re-add the div
                here (with "Unlocks left: {isPremium ? '50/day' : unlocksRemaining}"
                or similar) to restore it. */}
            </motion.div>
          )}
        </AnimatePresence>


        <FullPhoto
          open={photoOpen}
          onClose={() => setPhotoOpen(false)}
          image={recipe.image}
          title={recipe.title}
          caption={`${recipe.author.name}, ${recipe.time_minutes} min`}
        />

        <AnimatePresence>
          {searchingMatches && (
            <motion.div
              key="searching-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 z-30 pointer-events-none"
            >
              <TableSetting plateBox={PLATE_BOX} dishes={passingDishes} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <BottomSheet open={Boolean(pairedRecipeId)} onClose={() => setPairedRecipeId(null)} page>
        {pairedRecipeId && (
          <RecipeSheetContent recipeId={pairedRecipeId} viewerId={userId} onBack={() => setPairedRecipeId(null)} />
        )}
      </BottomSheet>

      <DiscoverIngredientPickerSheet
        mode={ingredientPickerMode}
        includedIngredients={includedIngredients}
        excludedIngredients={excludedIngredients}
        onClose={() => setIngredientPickerMode(null)}
        onSelect={handleIngredientFilterSelect}
      />

      <TiltModal
        zIndexBase={70}
        open={limitNoticeKind !== null}
        onClose={() => setLimitNoticeKind(null)}
        title={limitNoticeKind === 'unlock' ? 'Out of unlocks for now' : 'Out of saves for now'}
        tilt={-3}
        surfaceClassName="bg-[#FAF6EF]"
        decorations={<FoodStickerDecorationsBack />}
        decorationsFront={<FoodStickerDecorationsFront />}
      >
        <div className="flex flex-col items-center gap-4 pb-1 pt-1 text-center">
          <p className="text-sm text-foreground max-w-[30ch]">
            {limitNoticeKind === 'unlock'
              ? `You've unlocked all ${isPremium ? DAILY_LIMITS.unlock.premium : DAILY_LIMITS.unlock.free} recipes for today.`
              : `You've liked all ${isPremium ? DAILY_LIMITS.save.premium : DAILY_LIMITS.save.free} recipes for today.`}
          </p>
          <CountdownTimer
            cycleStartedAt={limitNoticeKind === 'unlock' ? unlocksResetAt : savesResetAt}
            now={limitNoticeNow}
          />

          <div className="mt-1 flex w-full flex-col items-center gap-3">
            <p className="text-xs text-muted-foreground max-w-[26ch]">
              Upgrade your plan for more saves and unlocks every day.
            </p>
            <button
              type="button"
              onPointerDownCapture={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setLimitNoticeKind(null)
                router.push(`/profile/${userId}?openSubscription=1`)
              }}
              className="flex h-11 w-full items-center justify-center rounded-full bg-foreground px-4 text-sm font-medium text-background cursor-pointer"
            >
              See Premium plans
            </button>
          </div>
        </div>
      </TiltModal>

      {unlockError && <p className="text-xs text-center text-destructive mt-2">{unlockError}</p>}

      {filterSheet}
      {ingredientPickerSheet}
    </div>
  )
}
