'use client'

import { useEffect, useRef, useState } from 'react'
import { BookMarked, X } from 'lucide-react'
import BottomSheet from '@/components/bottom-sheet'
import RecipePhotoGalleryEditor from '@/components/recipe-form/recipe-photo-gallery-editor'
import RecipeSidePairingSheet from '@/components/recipe-form/recipe-side-pairing-sheet'
import type { GalleryPhoto, PairingDraft, PairingRecipe } from '@/components/recipe-form/types'
import { createClient } from '@/lib/supabase/client'

// Matches the club_threads check constraints — title 1-100 chars, body
// up to 2000. Body has no client-side minimum beyond "not blank" even
// though the DB's own constraint only rejects NULL, not empty string;
// requiring real content is a UX call, not a data-integrity one.
const TITLE_MAX = 100
const BODY_MAX = 2000
// Same cap as MAX_COOK_PHOTOS in made-it-sheet.tsx.
const MAX_IMAGES = 3

export type NewThreadPayload = {
  title: string
  body: string
  imageFiles: File[]
  recipeId: string | null
}

type Props = {
  open: boolean
  userId: string
  onClose: () => void
  onCreate: (thread: NewThreadPayload) => void
  submitting?: boolean
}

export default function NewThreadSheet({ open, userId, onClose, onCreate, submitting = false }: Props) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')

  // Same input as made-it-sheet.tsx's "Cook it again" photo picker —
  // reusing RecipePhotoGalleryEditor directly (tilted photo stack,
  // swap/remove controls) rather than the flat thumbnail-row picker
  // this started with, so post creation actually matches that
  // established pattern instead of inventing a second one.
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [frontPhotoIndex, setFrontPhotoIndex] = useState(0)
  const [replacingPhotoId, setReplacingPhotoId] = useState<string | null>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  // Reuses RecipeSidePairingSheet wholesale — same "attach one of your
  // own or saved recipes" picker create-recipe-form.tsx uses for its
  // Side pairing, rather than building a second recipe-search UI. The
  // sheet only reads `.label` and `.matchedRecipe` off a PairingDraft,
  // so `type: 'Side'` here is inert — it's never rendered, just present
  // because the prop's type requires it.
  const [attachedRecipe, setAttachedRecipe] = useState<PairingDraft | null>(null)
  const [recipePickerOpen, setRecipePickerOpen] = useState(false)
  const [recipeSearchQuery, setRecipeSearchQuery] = useState('')
  const [recipeSearchResults, setRecipeSearchResults] = useState<PairingRecipe[]>([])
  const [recipeSearchLoading, setRecipeSearchLoading] = useState(false)
  const [savedRecipeIds, setSavedRecipeIds] = useState<string[] | null>(null)

  const canPost = title.trim().length > 0 && body.trim().length > 0 && !submitting

  // Same reset-on-open-change lesson as create-club-sheet.tsx: a
  // successful post closes this sheet programmatically from the parent
  // rather than through onClose, so the reset has to watch `open`
  // itself rather than being keyed off a specific close handler.
  useEffect(() => {
    if (open) return
    const timeout = setTimeout(() => {
      setTitle('')
      setBody('')
      setPhotos([])
      setFrontPhotoIndex(0)
      setReplacingPhotoId(null)
      setAttachedRecipe(null)
      setRecipePickerOpen(false)
      setRecipeSearchQuery('')
      setRecipeSearchResults([])
    }, 300)
    return () => clearTimeout(timeout)
  }, [open])

  // Fetched once per sheet-open (not per keystroke) — the search effect
  // below waits on this before running, same gate create-recipe-form.tsx
  // uses for its own Side-pairing search.
  useEffect(() => {
    if (!open) return
    const supabase = createClient()
    supabase
      .from('saved_recipes')
      .select('recipe_id')
      .eq('user_id', userId)
      .then(({ data, error }) => {
        if (error) {
          console.error('Failed to load saved recipe ids:', error)
          setSavedRecipeIds([])
          return
        }
        setSavedRecipeIds((data ?? []).map((r) => r.recipe_id))
      })
  }, [open, userId])

  // Same dual-query shape as create-recipe-form.tsx's Side-pairing
  // search: your own recipes plus whatever you've saved from others,
  // merged and deduped by id, owner names/handles resolved afterward
  // for display. An empty query still shows recent recipes to browse
  // rather than a blank sheet with nothing to tap.
  useEffect(() => {
    if (!recipePickerOpen || savedRecipeIds === null) return
    const trimmed = recipeSearchQuery.trim()

    setRecipeSearchLoading(true)
    const timeout = setTimeout(async () => {
      const supabase = createClient()

      let ownQuery = supabase
        .from('recipes')
        .select('id, title, image, user_id, created_at')
        .eq('user_id', userId)
      if (trimmed) ownQuery = ownQuery.ilike('title', `%${trimmed}%`)
      const { data: ownRecipes, error: ownError } = await ownQuery
        .order('created_at', { ascending: false })
        .limit(30)
      if (ownError) console.error('Failed to load your recipes:', ownError)

      let savedRecipes: { id: string; title: string; image: string | null; user_id: string; created_at: string }[] = []
      if (savedRecipeIds.length > 0) {
        let savedQuery = supabase
          .from('recipes')
          .select('id, title, image, user_id, created_at')
          .in('id', savedRecipeIds)
          .neq('user_id', userId)
        if (trimmed) savedQuery = savedQuery.ilike('title', `%${trimmed}%`)
        const { data, error } = await savedQuery.order('created_at', { ascending: false }).limit(30)
        if (error) console.error('Failed to load saved recipes:', error)
        else savedRecipes = data ?? []
      }

      const recipeById = new Map<string, { id: string; title: string; image: string | null; user_id: string; created_at: string }>()
      for (const r of ownRecipes ?? []) recipeById.set(r.id, r)
      for (const r of savedRecipes) recipeById.set(r.id, r)
      const merged = Array.from(recipeById.values()).sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )

      const ownerIds = Array.from(new Set(merged.map((r) => r.user_id)))
      const { data: profiles } = ownerIds.length
        ? await supabase.from('profiles').select('id, name, handle').in('id', ownerIds)
        : { data: [] }
      const profileById = new Map((profiles ?? []).map((p) => [p.id, p]))

      setRecipeSearchResults(
        merged.map((r) => ({
          id: r.id,
          title: r.title,
          image: r.image,
          user_id: r.user_id,
          ownerName: profileById.get(r.user_id)?.name ?? null,
          ownerHandle: profileById.get(r.user_id)?.handle ?? null,
        })),
      )
      setRecipeSearchLoading(false)
    }, 300)

    return () => clearTimeout(timeout)
  }, [recipeSearchQuery, recipePickerOpen, savedRecipeIds, userId])

  // Mirrors made-it-sheet.tsx's openGalleryPicker/handleGalleryFileSelect
  // pair exactly — same replace-vs-add distinction so swapping a photo
  // mid-stack keeps its position instead of moving to the end.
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
      setPhotos((rows) =>
        rows.map((r) => (r.id === id ? { ...r, file, preview: URL.createObjectURL(file) } : r)),
      )
      return
    }

    if (photos.length >= MAX_IMAGES) return
    setPhotos((rows) => [...rows, { id: `${Date.now()}-${Math.random()}`, file, preview: URL.createObjectURL(file) }])
  }

  function removePhoto(id: string) {
    setPhotos((rows) => rows.filter((r) => r.id !== id))
  }

  // Same auto-grow technique as create-recipe-form.tsx's step
  // textareas — height: auto then height: scrollHeight, so the body
  // grows to fit its full content instead of scrolling internally
  // within a fixed 8-row box.
  function autoResizeBody(el: HTMLTextAreaElement | null) {
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }

  function handlePost() {
    if (!canPost) return
    onCreate({
      title: title.trim(),
      body: body.trim(),
      imageFiles: photos.map((p) => p.file).filter((f): f is File => f !== null),
      recipeId: attachedRecipe?.matchedRecipe?.id ?? null,
    })
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="New post"
      fullHeight
      footer={
        <button
          type="button"
          onClick={handlePost}
          disabled={!canPost}
          className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
        >
          {submitting ? 'Posting…' : 'Post'}
        </button>
      }
    >
      <div className="flex flex-col gap-4">
        <RecipePhotoGalleryEditor
          galleryFiles={photos}
          frontGalleryIndex={frontPhotoIndex}
          maxGalleryPhotos={MAX_IMAGES}
          galleryInputRef={galleryInputRef}
          onFrontGalleryIndexChange={setFrontPhotoIndex}
          onOpenGalleryPicker={openGalleryPicker}
          onRemoveGalleryPhoto={removePhoto}
          onGalleryFileSelect={handleGalleryFileSelect}
        />

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="thread-title" className="text-xs font-medium text-muted-foreground">
              Title
            </label>
            <span className="text-xs text-muted-foreground/70">
              {title.length}/{TITLE_MAX}
            </span>
          </div>
          <input
            id="thread-title"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))}
            placeholder="What's this about?"
            className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground/50 focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="thread-body" className="text-xs font-medium text-muted-foreground">
              Body
            </label>
            <span className="text-xs text-muted-foreground/70">
              {body.length}/{BODY_MAX}
            </span>
          </div>
          <textarea
            id="thread-body"
            ref={(el) => autoResizeBody(el)}
            value={body}
            onChange={(e) => {
              setBody(e.target.value.slice(0, BODY_MAX))
              autoResizeBody(e.target)
            }}
            placeholder="Share something with the club…"
            rows={8}
            className="mt-1 w-full resize-none overflow-hidden rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground/50 focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </div>

        <div>
          <p className="text-xs font-medium text-muted-foreground">Attach a recipe</p>

          <div className="mt-1.5">
            {attachedRecipe?.matchedRecipe ? (
              // Same card shape as the actual feed display (see
              // club-view.tsx / profile-activity-feed.tsx) — image on
              // top, info row below — rather than a compact chip, so
              // what you're attaching previews the way it'll actually
              // look once posted.
              <div className="relative w-2/3 overflow-hidden rounded-xl border border-border bg-card">
                {attachedRecipe.matchedRecipe.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={attachedRecipe.matchedRecipe.image}
                    alt=""
                    className="h-auto w-full"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setAttachedRecipe(null)}
                  aria-label="Remove attached recipe"
                  className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur"
                >
                  <X size={15} />
                </button>
                <div className="px-2.5 py-2">
                  <p className="truncate text-sm font-medium text-foreground">
                    {attachedRecipe.matchedRecipe.title}
                  </p>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setRecipePickerOpen(true)}
                className="flex items-center gap-2.5 rounded-xl border border-dashed border-border px-3 py-2.5 text-left text-muted-foreground"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
                  <BookMarked size={15} />
                </span>
                <span className="text-sm font-medium">Attach a recipe</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <RecipeSidePairingSheet
        open={recipePickerOpen}
        userId={userId}
        sidePairing={attachedRecipe}
        searchQuery={recipeSearchQuery}
        searchResults={recipeSearchResults}
        loading={recipeSearchLoading}
        onClose={() => setRecipePickerOpen(false)}
        onSearchQueryChange={setRecipeSearchQuery}
        onRecipePicked={(recipe) => {
          setAttachedRecipe({ type: 'Side', label: recipe.title, matchedRecipe: recipe })
          setRecipePickerOpen(false)
        }}
        onClearPairing={() => setAttachedRecipe(null)}
      />
    </BottomSheet>
  )
}
