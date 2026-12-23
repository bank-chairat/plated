'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { RECIPE_UNITS, type RecipeUnit } from '@/lib/unit-conversion'
import { computeRecipeNutrition } from '@/lib/recipe-nutrition'

import type {
  CreateRecipeFormProps,
  GalleryPhoto,
  IngredientRow,
  IngredientSubstitutionDraft,
  PairingDraft,
  PairingRecipe,
  StepRow,
} from '@/components/recipe-form/types'

import {
  DIFFICULTIES,
  MAX_GALLERY_PHOTOS,
  SPICE_LEVELS,
} from '@/components/recipe-form/constants'

import {
  createIngredientId,
  nextRecipeRowId,
} from '@/components/recipe-form/helpers'

import { ArrowRight } from 'lucide-react'
import BottomSheet from '@/components/bottom-sheet'
import AddItemSheet from '@/components/groceries/add-item-sheet'
import AmountSheet from '@/components/groceries/amount-sheet'
import { BackButton, FACTS, useTitleBar } from '@/components/recipe-parts'
import { PairingsEditor, PhotosEditor } from '@/components/recipe-form/recipe-extras-editor'
import RecipeIngredientsEditor from '@/components/recipe-form/recipe-ingredients-editor'
import RecipeMusicPairingSheet from '@/components/recipe-form/recipe-music-pairing-sheet'
import RecipeNutritionPreview from '@/components/recipe-form/recipe-nutrition-preview'
import RecipePlateEditor from '@/components/recipe-form/recipe-plate-editor'
import RecipeSentence from '@/components/recipe-form/recipe-sentence'
import RecipeSidePairingSheet from '@/components/recipe-form/recipe-side-pairing-sheet'
import RecipeStepsEditor from '@/components/recipe-form/recipe-steps-editor'
import RecipeCollabPicker from '@/components/recipe-form/recipe-collab-picker'
import { inviteRecipeCoOwner, type SearchedProfile } from '@/lib/collab'
import { useAppToast } from '@/components/app-toast'


export default function CreateRecipeForm({
  userId,
  authorName,
  authorImage,
  authorLevel,
  onClose,
  mode = 'create',
  recipeId,
  initialRecipe,
  onBack,
  onSaved,
}: CreateRecipeFormProps) {
  const router = useRouter()
  const { showToast } = useAppToast()
  const isEdit = mode === 'edit'

  function handleClose() {
    if (onClose) onClose()
    else router.push(`/profile/${userId}`)
  }

  const fileInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState(initialRecipe?.title ?? '')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(initialRecipe?.plate_image ?? initialRecipe?.image ?? null)
  // 'file' is null for photos that already existed on the recipe (their
  // 'preview' is the real uploaded URL, nothing to upload again unless
  // replaced) and set for newly-picked photos (their 'preview' is a
  // local blob URL until save time).
  const [galleryFiles, setGalleryFiles] =
    useState<GalleryPhoto[]>(() =>
      (initialRecipe?.images ?? []).map((url) => ({
        id: nextRecipeRowId(),
        file: null,
        preview: url,
      })),
    )
  // When set, the next file picked from the gallery input replaces this
  // photo in place instead of appending a new one. Cleared on pick, and
  // also re-cleared any time the picker is opened in plain "add" mode so
  // a cancelled replace can't hijack a later add.
  const [replacingPhotoId, setReplacingPhotoId] = useState<string | null>(null)
  const [timeMinutes, setTimeMinutes] = useState(initialRecipe?.time_minutes ?? 30)
  const [servings, setServings] = useState(initialRecipe?.servings ?? 2)

  const [sidePairing, setSidePairing] = useState<PairingDraft | null>(
    initialRecipe?.pairings?.find((p) => p.type === 'Side') ?? null,
  )
  const [drinkPairing] = useState<PairingDraft | null>(
    initialRecipe?.pairings?.find((p) => p.type === 'Drink') ?? null,
  )
  const [sidePickerOpen, setSidePickerOpen] = useState(false)
  const [sideSearchQuery, setSideSearchQuery] = useState('')
  const [
    sideSearchResults,
    setSideSearchResults,
  ] = useState<PairingRecipe[]>([])

  const [sideSearchLoading, setSideSearchLoading] = useState(false)
  const [sideSavedIds, setSideSavedIds] = useState<string[] | null>(null)
  const [musicPairing, setMusicPairing] = useState<PairingDraft | null>(
    initialRecipe?.pairings?.find((p) => p.type === 'Music') ?? null,
  )
  const [musicPickerOpen, setMusicPickerOpen] = useState(false)
  const [customMusicName, setCustomMusicName] = useState('')
  const [musicSearchQuery, setMusicSearchQuery] = useState('')
  const [musicSearchResults, setMusicSearchResults] = useState<
    { id: string; title: string; artist: string; artworkUrl: string; previewUrl: string; storeUrl: string }[]
  >([])
  const [musicSearchLoading, setMusicSearchLoading] = useState(false)
  // Which result's preview is currently playing, if any — only one clip
  // plays at a time, tapping the same one again pauses it.
  const [playingPreviewId, setPlayingPreviewId] = useState<string | null>(null)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)
  const [difficulty, setDifficulty] = useState(initialRecipe?.difficulty ?? DIFFICULTIES[0])
  const [spiceLevel, setSpiceLevel] = useState(initialRecipe?.spice_level ?? SPICE_LEVELS[0])
  const [appliances, setAppliances] = useState<string[]>(initialRecipe?.appliances ?? [])
  const [tags, setTags] = useState<string[]>(initialRecipe?.tags ?? [])

  const [ingredients, setIngredients] = useState<IngredientRow[]>(() =>
    (initialRecipe?.ingredients ?? []).map((ingredient) => ({
      id: ingredient.id ?? createIngredientId(),
      name: ingredient.name,
      quantity:
        ingredient.quantity != null
          ? String(ingredient.quantity)
          : '',
      unit: (
        RECIPE_UNITS as readonly string[]
      ).includes(ingredient.unit ?? '')
        ? (ingredient.unit as RecipeUnit)
        : 'piece',
    })),
  )

  const [steps, setSteps] = useState<StepRow[]>(() =>
    (initialRecipe?.steps ?? []).map((text) => ({ id: nextRecipeRowId(), text })),
  )

  const [saving, setSaving] = useState(false)
  const [leaving, setLeaving] = useState(false)
  // Only meaningful in create mode — see RecipeCollabPicker's
  // onSelectionChange. Ignored entirely for edits, since
  // RecipeCollabPicker manages its own invites there directly.
  const [pendingCoOwners, setPendingCoOwners] = useState<SearchedProfile[]>([])
  const [pickerRowId, setPickerRowId] = useState<string | null>(null)
  const [amountPickerRowId, setAmountPickerRowId] = useState<string | null>(null)
  const [
    substitutions,
    setSubstitutions,
  ] = useState<IngredientSubstitutionDraft[]>([])

  const SUBSTITUTION_ROW_PREFIX = 'substitution:'

  function substitutionRowId(
    substitutionId: string,
    itemId: string,
  ) {
    return `${SUBSTITUTION_ROW_PREFIX}${substitutionId}:${itemId}`
  }

  function parseSubstitutionRowId(value: string | null) {
    if (
      !value ||
      !value.startsWith(SUBSTITUTION_ROW_PREFIX)
    ) {
      return null
    }

    const [substitutionId, itemId] = value
      .slice(SUBSTITUTION_ROW_PREFIX.length)
      .split(':')

    if (!substitutionId || !itemId) {
      return null
    }

    return {
      substitutionId,
      itemId,
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  // Opens the gallery file picker in either mode — pass a photo id to
  // replace that photo in place, or nothing to append a new one. Always
  // resets replacingPhotoId first so a previously cancelled replace
  // can't leak into a plain add.
  function openGalleryPicker(replaceId: string | null = null) {
    setReplacingPhotoId(replaceId)
    galleryInputRef.current?.click()
  }

  function handleGalleryFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (replacingPhotoId) {
      const id = replacingPhotoId
      setReplacingPhotoId(null)
      setGalleryFiles((rows) =>
        rows.map((r) => (r.id === id ? { ...r, file, preview: URL.createObjectURL(file) } : r)),
      )
      return
    }
    if (galleryFiles.length >= MAX_GALLERY_PHOTOS) return
    setGalleryFiles((rows) => [...rows, { id: nextRecipeRowId(), file, preview: URL.createObjectURL(file) }])
  }

  function removeGalleryPhoto(id: string) {
    setGalleryFiles((rows) => rows.filter((r) => r.id !== id))
  }

  function toggleAppliance(value: string) {
    setAppliances((a) => (a.includes(value) ? a.filter((x) => x !== value) : [...a, value]))
  }

  function toggleTag(tag: string) {
    setTags((t) => (t.includes(tag) ? t.filter((x) => x !== tag) : [...t, tag]))
  }

  function updateIngredient(id: string, field: 'name' | 'quantity' | 'unit', value: string) {
    setIngredients((rows) => rows.map((r) => (r.id === id ? { ...r, [field]: value } as IngredientRow : r)))
  }

  function handleIngredientPicked(name: string) {
    const substitutionTarget =
      parseSubstitutionRowId(pickerRowId)

    if (substitutionTarget) {
      setSubstitutions((current) =>
        current.map((substitution) =>
          substitution.id ===
            substitutionTarget.substitutionId
            ? {
              ...substitution,
              items: substitution.items.map((item) =>
                item.id ===
                  substitutionTarget.itemId
                  ? {
                    ...item,
                    name,
                  }
                  : item,
              ),
            }
            : substitution,
        ),
      )

      const rowId = substitutionRowId(
        substitutionTarget.substitutionId,
        substitutionTarget.itemId,
      )

      setPickerRowId(null)
      setAmountPickerRowId(rowId)
      return
    }

    if (pickerRowId === 'new') {
      const newId = createIngredientId()
      setIngredients((rows) => [
        ...rows,
        {
          id: newId,
          name,
          quantity: '',
          unit: 'piece',
        },
      ])
      setPickerRowId(null)
      setAmountPickerRowId(newId)
    } else if (pickerRowId) {
      const rowId = pickerRowId
      updateIngredient(rowId, 'name', name)
      setPickerRowId(null)
      setAmountPickerRowId(rowId)
    } else {
      setPickerRowId(null)
    }
  }

  function handleSideRecipePicked(
    recipe: PairingRecipe,
  ) {
    setSidePairing({
      type: 'Side',
      label: recipe.title,
      matchedRecipe: recipe,
    })

    setSidePickerOpen(false)
    setSideSearchQuery('')
    setSideSearchResults([])
  }

  function handleMusicSubmit() {
    const trimmed = customMusicName.trim()
    if (!trimmed) return
    setMusicPairing({ type: 'Music', label: trimmed })
    closeMusicPicker()
  }

  function handleMusicTrackPicked(track: {
    id: string
    title: string
    artist: string
    artworkUrl: string
    previewUrl: string
    storeUrl: string
  }) {
    setMusicPairing({
      type: 'Music',
      label: `${track.title} — ${track.artist}`,
      artist: track.artist,
      artworkUrl: track.artworkUrl,
      previewUrl: track.previewUrl,
      storeUrl: track.storeUrl,
    })
    closeMusicPicker()
  }

  function closeMusicPicker() {
    previewAudioRef.current?.pause()
    setPlayingPreviewId(null)
    setMusicPickerOpen(false)
    setCustomMusicName('')
    setMusicSearchQuery('')
    setMusicSearchResults([])
  }

  function togglePreview(id: string, url: string) {
    const audio = previewAudioRef.current
    if (!audio) return
    if (playingPreviewId === id) {
      audio.pause()
      setPlayingPreviewId(null)
      return
    }
    audio.src = url
    audio.play().catch(() => { })
    setPlayingPreviewId(id)
  }

  function removeIngredientRow(id: string) {
    setIngredients((rows) =>
      rows.filter((row) => row.id !== id),
    )
    setSubstitutions((current) =>
      current.filter(
        (substitution) =>
          substitution.ingredientId !== id,
      ),
    )
  }

  function updateStep(id: string, value: string) {
    setSteps((rows) => rows.map((r) => (r.id === id ? { ...r, text: value } : r)))
  }

  // Keeps each step's textarea sized to its actual content instead of a
  // fixed row count, so a one-line step doesn't reserve blank space that
  // the connecting line then runs through unnecessarily.
  function autoResizeStep(el: HTMLTextAreaElement | null) {
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }

  const stepTextareaRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map())

  function getStepTextareaRef(id: string) {
    return (element: HTMLTextAreaElement | null) => {
      if (element) {
        stepTextareaRefs.current.set(id, element)
        autoResizeStep(element)
      } else {
        stepTextareaRefs.current.delete(id)
      }
    }
  }

  // A single keystroke only re-measures the row being typed in. Whenever
  // rows are added or removed, re-measure every row — otherwise a row
  // whose height was set under different styling (or never remeasured
  // after another row's removal shifted things) can be left stuck at a
  // stale height, throwing off the connecting line next to it.
  useEffect(() => {
    stepTextareaRefs.current.forEach((el) => autoResizeStep(el))
  }, [steps.length])

  // Fetched once per sheet-open rather than on every keystroke — the
  // search effect below reads this instead of re-fetching it each time.
  useEffect(() => {
    if (!sidePickerOpen) {
      return
    }

    let cancelled = false

    setSideSavedIds(null)

    async function loadSavedRecipeIds() {
      const supabase = createClient()

      const { data, error } = await supabase
        .from('saved_recipes')
        .select('recipe_id')
        .eq('user_id', userId)

      if (cancelled) {
        return
      }

      if (error) {
        console.error(
          'Failed to load saved recipe IDs:',
          error,
        )

        setSideSavedIds([])
        return
      }

      setSideSavedIds(
        (data ?? []).map((row) => row.recipe_id),
      )
    }

    void loadSavedRecipeIds()

    return () => {
      cancelled = true
    }
  }, [sidePickerOpen, userId])

  useEffect(() => {
    if (!isEdit || !recipeId) {
      return
    }

    let cancelled = false

    async function loadSubstitutions() {
      const supabase = createClient()

      const {
        data: substitutionRows,
        error: substitutionError,
      } = await supabase
        .from('recipe_ingredient_substitutions')
        .select(`
          id,
          ingredient_id,
          title,
          note,
          sort_order
        `)
        .eq('recipe_id', recipeId)
        .order('sort_order', { ascending: true })

      if (cancelled) {
        return
      }

      if (substitutionError) {
        console.error(
          'Failed to load ingredient substitutions:',
          substitutionError,
        )
        return
      }

      const substitutionIds = (substitutionRows ?? []).map(
        (row) => row.id,
      )

      const {
        data: itemRows,
        error: itemError,
      } =
        substitutionIds.length > 0
          ? await supabase
            .from(
              'recipe_ingredient_substitution_items',
            )
            .select(`
                id,
                substitution_id,
                ingredient_name,
                quantity,
                unit,
                sort_order
              `)
            .in(
              'substitution_id',
              substitutionIds,
            )
            .order('sort_order', {
              ascending: true,
            })
          : {
            data: [],
            error: null,
          }

      if (cancelled) {
        return
      }

      if (itemError) {
        console.error(
          'Failed to load substitution items:',
          itemError,
        )
        return
      }

      setSubstitutions(
        (substitutionRows ?? []).map((row) => ({
          id: row.id,
          ingredientId: row.ingredient_id,
          title: row.title ?? '',
          note: row.note ?? '',
          items: (itemRows ?? [])
            .filter(
              (item) =>
                item.substitution_id === row.id,
            )
            .map((item) => ({
              id: item.id,
              name: item.ingredient_name,
              quantity:
                item.quantity != null
                  ? String(item.quantity)
                  : '',
              unit: item.unit as RecipeUnit,
            })),
        })),
      )
    }

    void loadSubstitutions()

    return () => {
      cancelled = true
    }
  }, [isEdit, recipeId])

  // Debounced search for the Music pairing picker — hits the server-side
  // iTunes proxy (lib note: see app/api/music-search/route.ts for why
  // iTunes rather than Spotify).
  useEffect(() => {
    if (!musicPickerOpen) return
    const trimmed = musicSearchQuery.trim()
    if (!trimmed) {
      setMusicSearchResults([])
      return
    }
    let cancelled = false
    setMusicSearchLoading(true)
    const timeout = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/music-search?term=${encodeURIComponent(trimmed)}`)
        const data = await res.json()
        if (!cancelled) setMusicSearchResults(data.results ?? [])
      } catch {
        if (!cancelled) setMusicSearchResults([])
      } finally {
        if (!cancelled) setMusicSearchLoading(false)
      }
    }, 300)
    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [musicSearchQuery, musicPickerOpen])

  // Debounced search for the Side pairing picker — looks up real recipes
  // by title so a Side pairing can link to one directly. Scoped to
  // recipes you created or have saved, not the whole app — pairing with
  // a recipe you have no relationship to isn't useful. With an empty
  // query, shows recent (own/saved) recipes to browse instead of leaving
  // the sheet blank with nothing to tap and no explanation why.
  useEffect(() => {
    if (!sidePickerOpen) {
      return
    }

    if (sideSavedIds === null) {
      return
    }

    const trimmed = sideSearchQuery.trim()
    let cancelled = false

    setSideSearchLoading(true)

    const timeout = window.setTimeout(
      async () => {
        const supabase = createClient()

        /*
         * Query 1:
         * Recipes created by the current user.
         */
        let ownRecipesQuery = supabase
          .from('recipes')
          .select('*')
          .eq('user_id', userId)

        /*
         * Do not allow the current recipe
         * to pair with itself while editing.
         */
        if (recipeId) {
          ownRecipesQuery = ownRecipesQuery.neq(
            'id',
            recipeId,
          )
        }

        if (trimmed) {
          ownRecipesQuery = ownRecipesQuery.ilike(
            'title',
            `%${trimmed}%`,
          )
        }

        const {
          data: ownRecipes,
          error: ownRecipesError,
        } = await ownRecipesQuery
          .order('created_at', {
            ascending: false,
          })
          .limit(30)

        if (cancelled) {
          return
        }

        if (ownRecipesError) {
          console.error(
            'Failed to load your pairing recipes:',
            ownRecipesError,
          )
        }

        /*
         * Query 2:
         * Recipes from other creators that
         * the current user has saved.
         */
        let savedRecipes: {
          id: string
          title: string
          image: string | null
          plate_image?: string | null
          user_id: string
          created_at: string
        }[] = []

        if (sideSavedIds.length > 0) {
          let savedRecipesQuery = supabase
            .from('recipes')
            .select('*')
            .in('id', sideSavedIds)
            .neq('user_id', userId)

          if (recipeId) {
            savedRecipesQuery =
              savedRecipesQuery.neq(
                'id',
                recipeId,
              )
          }

          if (trimmed) {
            savedRecipesQuery =
              savedRecipesQuery.ilike(
                'title',
                `%${trimmed}%`,
              )
          }

          const {
            data,
            error,
          } = await savedRecipesQuery
            .order('created_at', {
              ascending: false,
            })
            .limit(30)

          if (cancelled) {
            return
          }

          if (error) {
            console.error(
              'Failed to load saved pairing recipes:',
              error,
            )
          } else {
            savedRecipes = data ?? []
          }
        }

        /*
         * Merge both sets without duplicates.
         */
        const recipeById = new Map<
          string,
          {
            id: string
            title: string
            image: string | null
            plate_image?: string | null
            user_id: string
            created_at: string
          }
        >()

        for (const recipe of ownRecipes ?? []) {
          recipeById.set(recipe.id, recipe)
        }

        for (const recipe of savedRecipes) {
          recipeById.set(recipe.id, recipe)
        }

        const mergedRecipes = Array.from(
          recipeById.values(),
        ).sort(
          (first, second) =>
            new Date(second.created_at).getTime() -
            new Date(first.created_at).getTime(),
        )

        /*
         * Load the correct owner fields.
         *
         * Your profiles table uses:
         * - name
         * - handle
         */
        const ownerIds = Array.from(
          new Set(
            mergedRecipes.map(
              (recipe) => recipe.user_id,
            ),
          ),
        )

        const {
          data: profiles,
          error: profilesError,
        } =
          ownerIds.length > 0
            ? await supabase
              .from('profiles')
              .select('id, name, handle')
              .in('id', ownerIds)
            : {
              data: [],
              error: null,
            }

        if (cancelled) {
          return
        }

        if (profilesError) {
          console.error(
            'Failed to load pairing recipe owners:',
            profilesError,
          )
        }

        const profileById = new Map(
          (profiles ?? []).map((profile) => [
            profile.id,
            profile,
          ]),
        )

        const results: PairingRecipe[] =
          mergedRecipes.map((recipe) => {
            const owner = profileById.get(
              recipe.user_id,
            )

            return {
              id: recipe.id,
              title: recipe.title,
              image: recipe.plate_image ?? recipe.image,
              user_id: recipe.user_id,
              ownerName: owner?.name ?? null,
              ownerHandle:
                owner?.handle ?? null,
            }
          })

        setSideSearchResults(results)
        setSideSearchLoading(false)
      },
      trimmed ? 300 : 0,
    )

    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [
    sideSearchQuery,
    sidePickerOpen,
    sideSavedIds,
    userId,
    recipeId,
  ])

  // There is always one empty step waiting at the end.
  useEffect(() => {
    if (steps.length === 0 || steps[steps.length - 1].text.trim()) setSteps((rows) => [...rows, { id: nextRecipeRowId(), text: '' }])
  }, [steps])

  // Clearing a step removes it.
  function handleStepBlur(id: string) {
    setSteps((rows) => rows.filter((row, i) => row.id !== id || row.text.trim() || i === rows.length - 1))
  }

  function addInlineSubstitution(
    ingredientId: string,
  ) {
    const substitutionId = nextRecipeRowId()
    const itemId = createIngredientId()

    setSubstitutions((current) => [
      ...current,
      {
        id: substitutionId,
        ingredientId,
        title: '',
        note: '',
        items: [
          {
            id: itemId,
            name: '',
            quantity: '',
            unit: 'piece',
          },
        ],
      },
    ])

    setPickerRowId(
      substitutionRowId(
        substitutionId,
        itemId,
      ),
    )
  }

  function removeInlineSubstitution(
    substitutionId: string,
  ) {
    setSubstitutions((current) =>
      current.filter(
        (substitution) =>
          substitution.id !== substitutionId,
      ),
    )
  }

  function updateSubstitutionItem(
    substitutionId: string,
    itemId: string,
    field: 'name' | 'quantity' | 'unit',
    value: string,
  ) {
    setSubstitutions((current) =>
      current.map((substitution) =>
        substitution.id === substitutionId
          ? {
            ...substitution,
            items: substitution.items.map((item) =>
              item.id === itemId
                ? {
                  ...item,
                  [field]: value,
                }
                : item,
            ),
          }
          : substitution,
      ),
    )
  }

  async function syncSubstitutions(
    savedRecipeId: string,
  ) {
    const supabase = createClient()

    const { error: deleteError } = await supabase
      .from('recipe_ingredient_substitutions')
      .delete()
      .eq('recipe_id', savedRecipeId)

    if (deleteError) {
      throw deleteError
    }

    const cleanSubstitutions = substitutions
      .map((substitution, substitutionIndex) => ({
        ...substitution,
        title: substitution.title.trim(),
        note: substitution.note.trim(),
        sortOrder: substitutionIndex,
        items: substitution.items
          .map((item, itemIndex) => ({
            ...item,
            name: item.name.trim(),
            quantity:
              Number(item.quantity) || 0,
            sortOrder: itemIndex,
          }))
          .filter((item) => item.name),
      }))
      .filter(
        (substitution) =>
          substitution.items.length > 0,
      )

    for (const substitution of cleanSubstitutions) {
      const {
        data: insertedSubstitution,
        error: substitutionError,
      } = await supabase
        .from('recipe_ingredient_substitutions')
        .insert({
          recipe_id: savedRecipeId,
          ingredient_id:
            substitution.ingredientId,
          title:
            substitution.title || null,
          note:
            substitution.note || null,
          sort_order:
            substitution.sortOrder,
        })
        .select('id')
        .single()

      if (
        substitutionError ||
        !insertedSubstitution
      ) {
        throw (
          substitutionError ??
          new Error(
            'Could not save ingredient substitution.',
          )
        )
      }

      const { error: itemsError } = await supabase
        .from(
          'recipe_ingredient_substitution_items',
        )
        .insert(
          substitution.items.map((item) => ({
            substitution_id:
              insertedSubstitution.id,
            ingredient_name: item.name,
            quantity: item.quantity,
            unit: item.unit,
            sort_order: item.sortOrder,
          })),
        )

      if (itemsError) {
        throw itemsError
      }
    }
  }

  async function handleSave() {
    const trimmedTitle = title.trim()
    const cleanIngredients = ingredients
      .map((ingredient) => ({
        id: ingredient.id,
        name: ingredient.name.trim(),
        quantity: Number(ingredient.quantity) || 0,
        unit: ingredient.unit,
      }))
      .filter((ingredient) => ingredient.name)
    const cleanSteps = steps.map((s) => s.text.trim()).filter(Boolean)
    const parsedTime = timeMinutes
    const nutrition = computeRecipeNutrition(cleanIngredients, servings)

    if (!trimmedTitle) {
      showToast('Give your recipe a title.')
      return
    }
    if (!imagePreview) {
      showToast('Add a photo of your recipe.')
      return
    }
    if (!parsedTime || parsedTime <= 0) {
      showToast('Add a time estimate (in minutes).')
      return
    }
    if (cleanIngredients.length === 0) {
      showToast('Add at least one ingredient.')
      return
    }
    if (cleanSteps.length === 0) {
      showToast('Add at least one step.')
      return
    }

    setSaving(true)
    const supabase = createClient()

    // Falls back to whatever was already there (edit mode, unchanged
    // photo) rather than null, so leaving the hero photo untouched
    // during an edit doesn't wipe it out.
    let imageUrl: string | null = initialRecipe?.image ?? imagePreview

    if (imageFile) {
      const path = `${userId}/${Date.now()}-${imageFile.name}`
      const { error: uploadError } = await supabase.storage
        .from('recipe-images')
        .upload(path, imageFile, { upsert: true, contentType: imageFile.type })

      if (uploadError) {
        console.error('Failed to upload recipe image:', uploadError)
        showToast(uploadError.message || 'Could not upload your photo.')
        setSaving(false)
        return
      }

      const { data: publicUrlData } = supabase.storage.from('recipe-images').getPublicUrl(path)
      imageUrl = publicUrlData.publicUrl
    }

    const galleryUrls: string[] = []
    for (const [idx, row] of galleryFiles.entries()) {
      // No new file for this row — it's a photo that was already on the
      // recipe (or a replaced one whose upload already resolved to a
      // plain URL), so its current preview URL is the final value; only
      // freshly-picked files need uploading.
      if (!row.file) {
        galleryUrls.push(row.preview)
        continue
      }

      const path = `${userId}/${Date.now()}-gallery-${idx}-${row.file.name}`
      const { error: galleryUploadError } = await supabase.storage
        .from('recipe-images')
        .upload(path, row.file, { upsert: true, contentType: row.file.type })

      if (galleryUploadError) {
        console.error('Failed to upload gallery photo:', galleryUploadError)
        showToast(galleryUploadError.message || 'Could not upload one of your photos.')
        setSaving(false)
        return
      }

      const { data: galleryUrlData } = supabase.storage.from('recipe-images').getPublicUrl(path)
      galleryUrls.push(galleryUrlData.publicUrl)
    }

    const payload = {
      title: trimmedTitle,
      image: imageUrl,
      // Shown round, so the photo is its own plate until someone cuts one out.
      ...(imageFile ? { plate_image: imageUrl } : {}),
      images: galleryUrls,
      ingredients: cleanIngredients,
      steps: cleanSteps,
      time_minutes: parsedTime,
      difficulty,
      spice_level: spiceLevel,
      appliances,
      tags,
      servings,
      calories_per_serving: nutrition?.caloriesPerServing ?? null,
      protein_g_per_serving: nutrition?.proteinGPerServing ?? null,
      carbs_g_per_serving: nutrition?.carbsGPerServing ?? null,
      fat_g_per_serving: nutrition?.fatGPerServing ?? null,
      nutrition_incomplete: (nutrition?.skippedIngredients.length ?? 0) > 0,
      pairings: [sidePairing, drinkPairing, musicPairing].filter((p): p is PairingDraft => p !== null),
    }

    if (isEdit) {
      if (!recipeId) {
        showToast('Could not save your recipe.')
        setSaving(false)
        return
      }
      const { error: updateError } = await supabase.from('recipes').update(payload).eq('id', recipeId)

      if (updateError) {
        console.error('Failed to update recipe:', updateError)
        showToast(updateError.message || 'Could not save your recipe.')
        setSaving(false)
        return
      }

      try {
        await syncSubstitutions(recipeId)
      } catch (substitutionError) {
        console.error(
          'Failed to save substitutions:',
          substitutionError,
        )
        showToast(
          substitutionError instanceof Error
            ? substitutionError.message
            : 'Could not save ingredient substitutions.',
        )
        setSaving(false)
        return
      }

      setSaving(false)
      onSaved?.()
      onClose?.()
      router.refresh()
      return
    }

    const { data: inserted, error: insertError } = await supabase
      .from('recipes')
      .insert({ user_id: userId, ...payload })
      .select('id')
      .single()

    if (insertError) {
      console.error('Failed to create recipe:', insertError)
      showToast(insertError.message || 'Could not save your recipe.')
      setSaving(false)
      return
    }

    try {
      await syncSubstitutions(inserted.id)
    } catch (substitutionError) {
      console.error(
        'Failed to save substitutions:',
        substitutionError,
      )
      showToast(
        substitutionError instanceof Error
          ? substitutionError.message
          : 'Could not save ingredient substitutions.',
      )
      setSaving(false)
      return
    }

    // The recipe itself is already saved successfully at this point —
    // a failed invite here shouldn't block finishing the save (the
    // person can always invite from Edit afterward), so this doesn't
    // return early or block onSaved/onClose the way the checks above
    // do; it just logs and moves on. Invites are sent one at a time
    // (rather than in parallel) so a hit of the MAX_CO_OWNERS cap
    // partway through doesn't race with an insert that's still in
    // flight for an earlier invitee.
    for (const invitee of pendingCoOwners) {
      const { error: inviteError } = await inviteRecipeCoOwner(supabase, {
        recipeId: inserted.id,
        actorId: userId,
        inviteeId: invitee.id,
      })
      if (inviteError) {
        console.error('Failed to send recipe collab invite:', inviteError)
      }
    }

    setSaving(false)
    onSaved?.(inserted.id)
    onClose?.()
    router.refresh()
  }

  // Live preview, recomputed on every render from whatever's currently in
  // the ingredient list — same function used at save time, just fed the
  // in-progress state instead of the final cleaned payload.
  const previewNutrition = computeRecipeNutrition(
    ingredients
      .filter((i) => i.name.trim())
      .map((i) => ({ name: i.name.trim(), quantity: Number(i.quantity) || 0, unit: i.unit })),
    servings,
  )

  const amountPickerSubstitutionTarget =
    parseSubstitutionRowId(amountPickerRowId)

  const amountPickerSubstitutionItem =
    amountPickerSubstitutionTarget
      ? substitutions
        .find(
          (substitution) =>
            substitution.id ===
            amountPickerSubstitutionTarget.substitutionId,
        )
        ?.items.find(
          (item) =>
            item.id ===
            amountPickerSubstitutionTarget.itemId,
        ) ?? null
      : null

  const amountPickerRow: IngredientRow | null =
    amountPickerSubstitutionTarget &&
      amountPickerSubstitutionItem
      ? {
        id: amountPickerRowId ?? '',
        name:
          amountPickerSubstitutionItem.name,
        quantity:
          amountPickerSubstitutionItem.quantity,
        unit:
          amountPickerSubstitutionItem.unit,
      }
      : ingredients.find(
        (ingredient) =>
          ingredient.id === amountPickerRowId,
      ) ?? null

  const named = ingredients.filter((row) => row.name.trim())
  const written = steps.filter((step) => step.text.trim())
  const missing = [!imagePreview && 'a photo', !title.trim() && 'a name', named.length === 0 && 'ingredients', written.length === 0 && 'steps'].filter(Boolean) as string[]
  const started = !isEdit && missing.length < 4

  const titleRef = useRef<HTMLTextAreaElement>(null)
  const plateRef = useRef<HTMLSpanElement>(null)
  const bar = useTitleBar(titleRef, true)
  useEffect(() => { autoResizeStep(titleRef.current) }, [title])

  const leave = onBack ?? handleClose
  const editingSwap = parseSubstitutionRowId(amountPickerRowId)

  function changeAmount(field: 'quantity' | 'unit', value: string) {
    if (!amountPickerRowId) return
    if (editingSwap) updateSubstitutionItem(editingSwap.substitutionId, editingSwap.itemId, field, value)
    else updateIngredient(amountPickerRowId, field, value)
  }

  function removeRow() {
    if (!amountPickerRowId) return
    if (editingSwap) removeInlineSubstitution(editingSwap.substitutionId)
    else removeIngredientRow(amountPickerRowId)
    setAmountPickerRowId(null)
  }

  // Closing the list without choosing leaves no half-made swap behind.
  function closeIngredientPicker() {
    const swap = parseSubstitutionRowId(pickerRowId)
    if (swap) setSubstitutions((current) => current.filter((entry) => entry.id !== swap.substitutionId || entry.items[0]?.name))
    setPickerRowId(null)
  }

  const quiet = 'h-12 text-[15px] font-light text-muted-foreground'

  return (
    <div className="flex w-full min-w-0 flex-col">
      <div className="pointer-events-none sticky top-0 z-30 h-0">
        <div ref={bar.barRef} aria-hidden style={{ opacity: bar.solid }} className="absolute -inset-x-6 top-0 bg-background pb-2 pl-[4.75rem] pr-6 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <span className={`block truncate font-serif text-xl font-light leading-[2.75rem] text-foreground transition-opacity duration-200 ${bar.past ? 'opacity-100' : 'opacity-0'}`}>{title || 'New recipe'}</span>
        </div>
        <div className="pointer-events-auto absolute -left-3 top-[max(0.75rem,env(safe-area-inset-top))]">
          <BackButton plateRef={plateRef} onClick={() => (started ? setLeaving(true) : leave())} />
        </div>
      </div>

      <RecipePlateEditor plateRef={plateRef} preview={imagePreview} inputRef={fileInputRef} onPick={handleFileSelect} />

      <div className="flex flex-col gap-9 pb-32 pt-7">
        <div>
          <textarea
            ref={titleRef}
            value={title}
            rows={1}
            maxLength={80}
            onChange={(event) => setTitle(event.target.value.replace(/\n/g, ' '))}
            placeholder="Name your dish"
            aria-label="Name of the dish"
            className={`block w-full resize-none overflow-hidden bg-transparent font-serif font-light tracking-tight text-foreground outline-none placeholder:text-muted-foreground/50 ${title.length > 24 ? 'text-[2.1rem] leading-[1.06]' : 'text-[2.5rem] leading-[1.04]'}`}
          />
          <div className="mt-2 flex min-h-11 items-center gap-2">
            <span className="relative flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-[10px] text-foreground">
              {authorImage ? <Image src={authorImage} alt="" fill className="object-cover" /> : authorName[0]?.toUpperCase()}
            </span>
            <span className={`truncate ${FACTS}`}><span className="text-foreground">{authorName}</span><span className="ml-2">{timeMinutes} min, {difficulty.toLowerCase()}</span></span>
          </div>
          <RecipeCollabPicker recipeId={isEdit ? recipeId : undefined} userId={userId} onSelectionChange={setPendingCoOwners} />
        </div>

        <RecipeSentence
          timeMinutes={timeMinutes}
          servings={servings}
          difficulty={difficulty}
          spiceLevel={spiceLevel}
          appliances={appliances}
          tags={tags}
          onTimeChange={setTimeMinutes}
          onServingsChange={setServings}
          onDifficultyChange={setDifficulty}
          onSpiceLevelChange={setSpiceLevel}
          onToggleAppliance={toggleAppliance}
          onToggleTag={toggleTag}
        />

        <RecipeIngredientsEditor
          servings={servings}
          ingredients={ingredients}
          substitutions={substitutions}
          onAdd={() => setPickerRowId('new')}
          onEdit={setAmountPickerRowId}
          swapRowId={substitutionRowId}
        />

        <RecipeStepsEditor steps={steps} onStepChange={updateStep} onStepBlur={handleStepBlur} getTextareaRef={getStepTextareaRef} onAutoResize={autoResizeStep} />

        {previewNutrition && <RecipeNutritionPreview nutrition={previewNutrition} hasIngredients />}

        <PairingsEditor
          side={sidePairing}
          song={musicPairing}
          onPickSide={() => setSidePickerOpen(true)}
          onPickSong={() => setMusicPickerOpen(true)}
          onRemoveSide={() => setSidePairing(null)}
          onRemoveSong={() => setMusicPairing(null)}
        />

        <PhotosEditor photos={galleryFiles} max={MAX_GALLERY_PHOTOS} inputRef={galleryInputRef} onPick={handleGalleryFileSelect} onAdd={() => openGalleryPicker()} onReplace={openGalleryPicker} onRemove={removeGalleryPhoto} />
      </div>

      {/* In thumb reach the whole time, and says what's left. */}
      <div className="pointer-events-none sticky bottom-0 z-20 -mx-6 -mt-28 flex h-28 items-end justify-between gap-4 bg-gradient-to-t from-background from-60% to-transparent px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <span className={`min-w-0 py-3 leading-snug ${FACTS}`}>{missing.length > 0 && `Still needs ${missing.length > 1 ? `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}` : missing[0]}`}</span>
        <button type="button" onClick={handleSave} disabled={saving || missing.length > 0} className="pointer-events-auto flex h-12 shrink-0 items-center gap-1.5 text-[15px] text-foreground disabled:opacity-35">
          {saving ? 'Saving' : isEdit ? 'Save' : 'Share it'}
          <ArrowRight size={16} strokeWidth={1.5} />
        </button>
      </div>

      <AddItemSheet
        open={pickerRowId !== null}
        zIndexBase={70}
        placeholder={parseSubstitutionRowId(pickerRowId) ? 'What works instead?' : 'What goes in?'}
        activeNames={new Set(named.map((row) => row.name.toLowerCase()))}
        onClose={closeIngredientPicker}
        onIngredientPress={(ingredient) => handleIngredientPicked(ingredient.name)}
      />

      <AmountSheet
        open={amountPickerRow !== null}
        zIndexBase={70}
        item={amountPickerRow ? { name: amountPickerRow.name, category: '' } : null}
        quantity={amountPickerRow?.quantity ?? ''}
        unit={amountPickerRow?.unit ?? 'piece'}
        confirmLabel="Done →"
        onClose={() => setAmountPickerRowId(null)}
        onQuantityChange={(value) => changeAmount('quantity', value)}
        onUnitChange={(unit) => changeAmount('unit', unit)}
        onConfirm={() => setAmountPickerRowId(null)}
      >
        <button type="button" onClick={removeRow} className={quiet}>Remove</button>
        {!editingSwap && (
          <button
            type="button"
            onClick={() => {
              const id = amountPickerRowId
              setAmountPickerRowId(null)
              if (id) addInlineSubstitution(id)
            }}
            className={quiet}
          >
            Add a swap
          </button>
        )}
      </AmountSheet>

      <BottomSheet zIndexBase={70} open={leaving} onClose={() => setLeaving(false)} minHeightVh={0}>
        <div className="pb-3 text-center">
          <p className={`mb-2 ${FACTS}`}>This recipe isn’t shared yet.</p>
          <button type="button" onClick={() => setLeaving(false)} className="flex h-14 w-full items-center justify-center font-serif text-2xl font-light text-foreground">Keep writing</button>
          <button type="button" onClick={leave} className="flex h-14 w-full items-center justify-center font-serif text-2xl font-light text-muted-foreground">Throw it away</button>
        </div>
      </BottomSheet>

      <RecipeSidePairingSheet
        open={sidePickerOpen}
        userId={userId}
        searchQuery={sideSearchQuery}
        searchResults={sideSearchResults}
        loading={sideSearchLoading}
        onClose={() => {
          setSidePickerOpen(false)
          setSideSearchQuery('')
          setSideSearchResults([])
        }}
        onSearchQueryChange={setSideSearchQuery}
        onRecipePicked={handleSideRecipePicked}
      />

      <RecipeMusicPairingSheet
        open={musicPickerOpen}
        musicPairing={musicPairing}
        customMusicName={customMusicName}
        searchQuery={musicSearchQuery}
        searchResults={musicSearchResults}
        loading={musicSearchLoading}
        playingPreviewId={playingPreviewId}
        previewAudioRef={previewAudioRef}
        onClose={closeMusicPicker}
        onClearPairing={() => {
          setMusicPairing(null)
          closeMusicPicker()
        }}
        onSearchQueryChange={setMusicSearchQuery}
        onCustomMusicNameChange={setCustomMusicName}
        onTrackPicked={handleMusicTrackPicked}
        onTogglePreview={togglePreview}
        onPreviewEnded={() => setPlayingPreviewId(null)}
        onSubmitCustomMusic={handleMusicSubmit}
      />
    </div>
  )
}
