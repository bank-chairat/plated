'use client'

import { useEffect, useRef, useState } from 'react'
import { BookMarked, X } from 'lucide-react'
import BottomSheet from '@/components/bottom-sheet'
import RecipePhotoGalleryEditor from '@/components/recipe-form/recipe-photo-gallery-editor'
import RecipeSidePairingSheet from '@/components/recipe-form/recipe-side-pairing-sheet'
import type { GalleryPhoto, PairingDraft, PairingRecipe } from '@/components/recipe-form/types'
import { createClient } from '@/lib/supabase/client'

const TITLE_MAX = 100
const BODY_MAX = 2000
const MAX_IMAGES = 3

export type EditThreadPayload = {
  title: string
  body: string
  photos: GalleryPhoto[]
  recipeId: string | null
}

type Props = {
  open: boolean
  userId: string
  title: string
  body: string
  images: string[]
  recipe: { id: string; title: string; image: string | null } | null
  saving?: boolean
  deleting?: boolean
  onClose: () => void
  onSave: (values: EditThreadPayload) => void
  onDelete: () => void
}

export default function EditThreadSheet({
  open,
  userId,
  title: initialTitle,
  body: initialBody,
  images: initialImages,
  recipe: initialRecipe,
  saving = false,
  deleting = false,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const [title, setTitle] = useState(initialTitle)
  const [body, setBody] = useState(initialBody)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)

  // Same tilted-stack input as new-thread-sheet.tsx / made-it-sheet.tsx —
  // existing photos are pre-filled with file: null (see
  // recipe-photo-gallery-editor.tsx and create-recipe-form.tsx's
  // identical pattern), meaning "reuse this URL as-is on save" rather
  // than "upload a new file". Only entries that pick up a real File
  // (added or swapped in) need uploading in handleEditThread.
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [frontPhotoIndex, setFrontPhotoIndex] = useState(0)
  const [replacingPhotoId, setReplacingPhotoId] = useState<string | null>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  // Same reused RecipeSidePairingSheet as new-thread-sheet.tsx — see
  // that file's comment for why `type: 'Side'` here is inert.
  const [attachedRecipe, setAttachedRecipe] = useState<PairingDraft | null>(null)
  const [recipePickerOpen, setRecipePickerOpen] = useState(false)
  const [recipeSearchQuery, setRecipeSearchQuery] = useState('')
  const [recipeSearchResults, setRecipeSearchResults] = useState<PairingRecipe[]>([])
  const [recipeSearchLoading, setRecipeSearchLoading] = useState(false)
  const [savedRecipeIds, setSavedRecipeIds] = useState<string[] | null>(null)

  useEffect(() => {
    if (!open) return

    setTitle(initialTitle)
    setBody(initialBody)
    setPhotos(initialImages.map((url, i) => ({ id: `existing-${i}-${url}`, file: null, preview: url })))
    setFrontPhotoIndex(0)
    setReplacingPhotoId(null)
    setAttachedRecipe(
      initialRecipe
        ? { type: 'Side', label: initialRecipe.title, matchedRecipe: { ...initialRecipe, user_id: userId, ownerName: null, ownerHandle: null } }
        : null,
    )
    setRecipePickerOpen(false)
    setRecipeSearchQuery('')
    setRecipeSearchResults([])
    setConfirmDeleteOpen(false)
  }, [open, initialTitle, initialBody, initialImages, initialRecipe, userId])

  // Fetched once per sheet-open, same gate as new-thread-sheet.tsx.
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

  // Same dual-query (own + saved recipes) search as new-thread-sheet.tsx.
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
  // within a fixed 8-row box. Called both via ref (so it's already
  // sized correctly the moment the sheet opens with existing text)
  // and on every keystroke.
  function autoResizeBody(el: HTMLTextAreaElement | null) {
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }

  const trimmedTitle = title.trim()
  const trimmedBody = body.trim()

  // Photos changed if the count differs, or if any entry's identity
  // changed (a swapped-in File, or a different existing URL/order) —
  // comparing (id, whether it now carries a file) per position catches
  // adds/removes/reorders/swaps without needing a deep image-content diff.
  const photosChanged =
    photos.length !== initialImages.length ||
    photos.some((p, i) => p.file !== null || p.preview !== initialImages[i])

  const recipeChanged = (attachedRecipe?.matchedRecipe?.id ?? null) !== (initialRecipe?.id ?? null)

  const changed =
    trimmedTitle !== initialTitle.trim() ||
    trimmedBody !== initialBody.trim() ||
    photosChanged ||
    recipeChanged

  const canSave =
    trimmedTitle.length > 0 &&
    trimmedBody.length > 0 &&
    changed &&
    !saving &&
    !deleting

  return (
    <>
      <BottomSheet
        open={open}
        onClose={onClose}
        title="Edit post"
        fullHeight
        footer={
          <button
            type="button"
            disabled={!canSave}
            onClick={() =>
              onSave({
                title: trimmedTitle,
                body: trimmedBody,
                photos,
                recipeId: attachedRecipe?.matchedRecipe?.id ?? null,
              })
            }
            className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
          >
            {saving ? 'Saving…' : 'Save'}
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
              <label
                htmlFor="edit-thread-title"
                className="text-xs font-medium text-muted-foreground"
              >
                Title
              </label>

              <span className="text-xs text-muted-foreground/70">
                {title.length}/{TITLE_MAX}
              </span>
            </div>

            <input
              id="edit-thread-title"
              autoFocus
              value={title}
              onChange={(e) =>
                setTitle(e.target.value.slice(0, TITLE_MAX))
              }
              className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="edit-thread-body"
                className="text-xs font-medium text-muted-foreground"
              >
                Body
              </label>

              <span className="text-xs text-muted-foreground/70">
                {body.length}/{BODY_MAX}
              </span>
            </div>

            <textarea
              id="edit-thread-body"
              ref={(el) => autoResizeBody(el)}
              value={body}
              onChange={(e) => {
                setBody(e.target.value.slice(0, BODY_MAX))
                autoResizeBody(e.target)
              }}
              rows={8}
              className="mt-1 w-full resize-none overflow-hidden rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          </div>

          <div>
            <p className="text-xs font-medium text-muted-foreground">Attach a recipe</p>

            <div className="mt-1.5">
              {attachedRecipe?.matchedRecipe ? (
                // Same card shape as the actual feed display (see
                // club-view.tsx / profile-activity-feed.tsx) — image on
                // top, info row below — rather than a compact chip.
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

          <button
            type="button"
            disabled={saving || deleting}
            onClick={() => setConfirmDeleteOpen(true)}
            className="mt-4 w-fit text-sm font-medium text-foreground underline underline-offset-4 disabled:opacity-40"
          >
            Delete post
          </button>
        </div>
      </BottomSheet>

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

      <BottomSheet
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete post?"
        minHeightVh={0}
        zIndexBase={70}
      >
        <div className="pb-2 text-center">
          <p className="text-sm text-muted-foreground">
            This will also remove the comments on this post.
          </p>

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(false)}
              disabled={deleting}
              className="flex-1 rounded-xl bg-secondary py-3 text-sm font-semibold text-secondary-foreground"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={deleting}
              onClick={onDelete}
              className="flex-1 rounded-xl bg-foreground py-3 text-sm font-semibold text-background disabled:opacity-40"
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      </BottomSheet>
    </>
  )
}
