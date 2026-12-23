'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { ArrowRight, X } from 'lucide-react'
import { FACTS } from '@/components/recipe-parts'
import { createClient } from '@/lib/supabase/client'
import BottomSheet from '@/components/bottom-sheet'
import type { GalleryPhoto } from '@/components/recipe-form/types'
import {
  inviteCookCoOwner,
  leaveCookCollaboration,
  searchProfiles,
  MAX_CO_OWNERS,
  type SearchedProfile,
} from '@/lib/collab'

const MAX_COOK_PHOTOS = 3

/** "in 5 hours", "in 40 minutes", "in a few minutes" — mirrors the
 * relative-time helpers used elsewhere (recipe-reviews-section.tsx,
 * profile-activity-feed.tsx) but forward-looking instead of "ago". */
function formatRetryAfter(retryAfterIso: string): string {
  const diffMs = new Date(retryAfterIso).getTime() - Date.now()
  if (diffMs <= 0) return 'in a moment'

  const diffMin = Math.round(diffMs / 60000)
  if (diffMin < 1) return 'in a moment'
  if (diffMin < 60) return `in ${diffMin} minute${diffMin === 1 ? '' : 's'}`

  const diffHr = Math.round(diffMin / 60)
  return `in about ${diffHr} hour${diffHr === 1 ? '' : 's'}`
}

type EditingCook = {
  /** The specific recipe_cooks row being edited — a "cooked" entry can
   * represent several collapsed logs (see lib/activity-feed.ts), so
   * editing only ever targets the one whose photos/note are currently
   * shown, not the whole history. */
  rowId: string
  photoUrls: string[]
  note: string | null
  /** Current collaborators on this cook, if any — lets the edit sheet
   * show "already invited X" / "cooking with X" instead of offering to
   * invite people from scratch every time you edit. Empty covers both
   * "never invited" and "every invite declined", which look the same
   * here: empty co-owner slots you can fill again. */
  coOwners?: { id: string; name: string; image: string | null }[]
}

type Props = {
  open: boolean
  onClose: () => void
  recipeId: string
  userId: string
  /** True once the person has already logged at least one cook of this
   * recipe — changes the sheet's title/button copy from "I made this"
   * to "Cook again", same distinction the icon itself makes. Ignored
   * when editingCook is set. */
  hasMadeItBefore: boolean
  onLogged: (result: { timesCooked: number; totalCooks: number }) => void
  /** When set, this sheet edits that existing cook's photos/note in
   * place (a direct update, no cooldown, no new row) instead of
   * logging a brand-new cook. Pass the current photos/note so the
   * picker opens pre-filled. */
  editingCook?: EditingCook | null
  /** False when the person editing is the co-owner rather than the
   * original owner — hides the whole "cook this with someone" section,
   * since co-owner management is the original owner's call (a
   * co-owner removes themselves via "Leave" on their own profile, not
   * by editing the shared cook). Ignored outside edit mode, since a
   * brand-new cook obviously has no existing co-owner status to
   * respect. */
  canManageCoOwner?: boolean
  /** Called after a successful edit with the saved photos/note, so a
   * parent tracking its own local event list can update it immediately
   * — same reasoning as onLogged, just for the edit path. */
  onEdited?: (result: { photoUrls: string[]; note: string | null }) => void
}

/** Bottom sheet for logging a cook with up to MAX_COOK_PHOTOS photos of
 * what the person actually made and a short note — the richer
 * alternative to a bare tap. Everything stays optional: someone in a
 * hurry can still just hit "Log it" with nothing filled in. Doubles as
 * the editor for an existing cook (see editingCook) — same picker, same
 * layout, just a direct update instead of a new logged cook.
 *
 * It looks like the entry it becomes on the Activity tab (see
 * profile-activity-feed.tsx): the plate half off the edge, your words
 * beside it. Your photo takes the plate's place as soon as you pick one.
 */
export default function MadeItSheet({
  open,
  onClose,
  recipeId,
  userId,
  hasMadeItBefore,
  onLogged,
  editingCook = null,
  canManageCoOwner = true,
  onEdited,
}: Props) {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [dish, setDish] = useState<{ title: string; image: string; plate_image?: string | null } | null>(null)
  const wordsRef = useRef<HTMLTextAreaElement>(null)
  const [replacingPhotoId, setReplacingPhotoId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  // Co-owner picker — up to MAX_CO_OWNERS people you tag as having
  // cooked this with you. Each stays a pending invite until they
  // accept (see lib/collab.ts); the sheet just needs to know who's
  // currently selected/attached, not the acceptance status, since a
  // fresh invite always starts pending. Diffed against
  // initialCoOwnerIds on submit to figure out who's newly added vs.
  // removed, rather than sending an invite/leave on every pick.
  const [coOwners, setCoOwners] = useState<SearchedProfile[]>([])
  const [initialCoOwnerIds, setInitialCoOwnerIds] = useState<string[]>([])
  const [showCoOwnerPicker, setShowCoOwnerPicker] = useState(false)
  const [coOwnerQuery, setCoOwnerQuery] = useState('')
  const [coOwnerResults, setCoOwnerResults] = useState<SearchedProfile[]>([])
  const [coOwnerSearching, setCoOwnerSearching] = useState(false)

  // Pre-fill from the cook being edited whenever the sheet opens for
  // it — existing photos carry file: null (see RecipePhotoGalleryEditor
  // and create-recipe-form.tsx's identical pattern), meaning "reuse
  // this URL as-is on save" rather than "upload a new file".
  useEffect(() => {
    if (!open) return
    if (editingCook) {
      setPhotos(
        editingCook.photoUrls.map((url, i) => ({
          id: `existing-${i}-${url}`,
          file: null,
          preview: url,
        })),
      )
      setNote(editingCook.note ?? '')
      setCoOwners(editingCook.coOwners ?? [])
      setInitialCoOwnerIds((editingCook.coOwners ?? []).map((c) => c.id))
    } else {
      setPhotos([])
      setNote('')
      setCoOwners([])
      setInitialCoOwnerIds([])
    }
    setReplacingPhotoId(null)
    setShowCoOwnerPicker(false)
    setCoOwnerQuery('')
    setCoOwnerResults([])
    setError(null)
  }, [open, editingCook])

  // The dish's own plate stands in until there's a photo.
  useEffect(() => {
    if (!open) return
    let cancelled = false
    createClient().from('recipes').select('*').eq('id', recipeId).single().then(({ data }) => {
      if (!cancelled && data) setDish(data)
    })
    return () => { cancelled = true }
  }, [open, recipeId])

  // The words grow the way they will once posted.
  useEffect(() => {
    const words = wordsRef.current
    if (!words) return
    words.style.height = 'auto'
    words.style.height = `${words.scrollHeight}px`
  }, [note, open, dish])

  // Debounced search — same "wait for a pause in typing" pattern most
  // search-as-you-type inputs use, just inlined here rather than
  // pulled into a shared hook for one call site.
  useEffect(() => {
    if (!showCoOwnerPicker) return
    const query = coOwnerQuery.trim()
    if (!query) {
      setCoOwnerResults([])
      return
    }

    setCoOwnerSearching(true)
    const timeout = setTimeout(async () => {
      const supabase = createClient()
      const results = await searchProfiles(supabase, query, [
        userId,
        ...coOwners.map((c) => c.id),
      ])
      setCoOwnerResults(results)
      setCoOwnerSearching(false)
    }, 300)

    return () => clearTimeout(timeout)
  }, [coOwnerQuery, showCoOwnerPicker, userId, coOwners])

  function resetAndClose() {
    setPhotos([])
    setReplacingPhotoId(null)
    setNote('')
    setCoOwners([])
    setInitialCoOwnerIds([])
    setShowCoOwnerPicker(false)
    setCoOwnerQuery('')
    setCoOwnerResults([])
    setError(null)
    onClose()
  }

  // Mirrors create-recipe-form.tsx's own openGalleryPicker/
  // handleGalleryFileSelect pair — same replace-vs-add distinction so a
  // photo mid-way through the stack can be swapped without losing its
  // position (see RecipePhotoGalleryEditor's swipe-right "Change photo").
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
        rows.map((r) =>
          r.id === id ? { ...r, file, preview: URL.createObjectURL(file) } : r,
        ),
      )
      return
    }

    if (photos.length >= MAX_COOK_PHOTOS) return
    setPhotos((rows) => [
      ...rows,
      {
        id: `${Date.now()}-${Math.random()}`,
        file,
        preview: URL.createObjectURL(file),
      },
    ])
  }

  /** The first photo is the plate. */
  function putFirst(id: string) {
    setPhotos((rows) => [...rows.filter((row) => row.id === id), ...rows.filter((row) => row.id !== id)])
  }

  function removePhoto(id: string) {
    setPhotos((rows) => rows.filter((r) => r.id !== id))
  }

  async function handleSubmit() {
    if (saving) return
    setSaving(true)
    setError(null)

    const supabase = createClient()
    const photoUrls: string[] = []

    for (const photo of photos) {
      // Existing photo carried over unchanged (see the pre-fill effect
      // above) — reuse its URL rather than re-uploading.
      if (!photo.file) {
        photoUrls.push(photo.preview)
        continue
      }

      const path = `${userId}/${Date.now()}-cook-${photo.file.name}`
      const { error: uploadError } = await supabase.storage
        .from('recipe-images')
        .upload(path, photo.file, {
          upsert: true,
          contentType: photo.file.type,
        })

      if (uploadError) {
        console.error('Failed to upload cook photo:', uploadError)
        setError(uploadError.message || 'Could not upload one of your photos.')
        setSaving(false)
        return
      }

      const { data: publicUrlData } = supabase.storage
        .from('recipe-images')
        .getPublicUrl(path)
      photoUrls.push(publicUrlData.publicUrl)
    }

    if (editingCook) {
      const trimmedNote = note.trim() || null
      const { error: updateError } = await supabase
        .from('recipe_cooks')
        .update({
          photo_urls: photoUrls.length > 0 ? photoUrls : null,
          note: trimmedNote,
        })
        .eq('id', editingCook.rowId)

      if (updateError) {
        console.error('Failed to update cook:', updateError)
        setError(updateError.message || 'Could not save your changes.')
        setSaving(false)
        return
      }

      // Co-owners changed — invite anyone newly added, and remove
      // anyone dropped since the sheet opened. Untouched selections
      // (still in both lists) skip this entirely, same as when there
      // was never any collaboration to begin with.
      const currentIds = coOwners.map((c) => c.id)
      const addedCoOwners = coOwners.filter((c) => !initialCoOwnerIds.includes(c.id))
      const removedIds = initialCoOwnerIds.filter((id) => !currentIds.includes(id))

      for (const invitee of addedCoOwners) {
        const { error: inviteError } = await inviteCookCoOwner(supabase, {
          cookId: editingCook.rowId,
          recipeId,
          actorId: userId,
          inviteeId: invitee.id,
        })
        if (inviteError) {
          console.error('Failed to send collab invite:', inviteError)
          setError('Saved, but could not send one of the invites. Please try again.')
          setSaving(false)
          return
        }
      }

      for (const removedId of removedIds) {
        const { error: clearError } = await leaveCookCollaboration(supabase, {
          cookId: editingCook.rowId,
          coOwnerId: removedId,
        })
        if (clearError) {
          console.error('Failed to remove collaborator:', clearError)
          setError('Saved, but could not remove one of the collaborators. Please try again.')
          setSaving(false)
          return
        }
      }

      setSaving(false)
      onEdited?.({ photoUrls, note: trimmedNote })
      resetAndClose()
      return
    }

    const { data, error: rpcError } = await supabase.rpc(
      'log_recipe_cooked',
      {
        p_recipe_id: recipeId,
        p_photo_urls: photoUrls.length > 0 ? photoUrls : null,
        p_note: note.trim() || null,
      },
    )

    if (rpcError) {
      console.error('Failed to log cook:', rpcError)
      setError('Could not log this right now. Please try again.')
      setSaving(false)
      return
    }

    if (!data?.success) {
      setError(
        data?.error === 'too_soon'
          ? `You already logged this recently. You can log it again ${data.retry_after ? formatRetryAfter(data.retry_after) : 'in a bit'}.`
          : 'Could not log this right now. Please try again.',
      )
      setSaving(false)
      return
    }

    if (coOwners.length > 0 && data.id) {
      for (const invitee of coOwners) {
        const { error: inviteError } = await inviteCookCoOwner(supabase, {
          cookId: data.id,
          recipeId,
          actorId: userId,
          inviteeId: invitee.id,
        })
        if (inviteError) {
          console.error('Failed to send collab invite:', inviteError)
          // The cook itself already saved successfully — worth surfacing
          // that the invite specifically is what failed, not the whole
          // action, so it doesn't read as "nothing happened."
          setError('Logged, but could not send one of the invites. Please try again from Edit.')
          setSaving(false)
          return
        }
      }
    }

    setSaving(false)
    onLogged({
      timesCooked: data.times_cooked,
      totalCooks: data.total_cooks,
    })
    resetAndClose()
  }

  const picture = photos[0]?.preview ?? dish?.plate_image ?? dish?.image

  return (
    <BottomSheet
      open={open}
      onClose={resetAndClose}
      minHeightVh={0}
      contentClassName="overflow-x-clip pb-[max(1rem,env(safe-area-inset-bottom))] [container-type:inline-size]"
      zIndexBase={70}
    >
      <input ref={galleryInputRef} type="file" accept="image/*" onChange={handleGalleryFileSelect} className="hidden" />

      <div className="flex min-h-[63cqw] items-center gap-[5cqw]">
        <button
          type="button"
          onClick={() => openGalleryPicker(photos[0]?.id ?? null)}
          aria-label={photos[0] ? 'Change the photo' : 'Add your photo'}
          className={`relative -ml-[16.5cqw] size-[63cqw] shrink-0 overflow-hidden bg-secondary ${picture && !photos[0] && !dish?.plate_image ? 'rounded-[2.5rem]' : 'rounded-full'}`}
        >
          {picture && <Image src={picture} alt="" fill className="object-cover" />}
        </button>

        <div className="min-w-0 flex-1 pr-6">
          <textarea
            ref={wordsRef}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="How did it turn out?"
            aria-label="How did it turn out?"
            rows={1}
            className="block w-full resize-none overflow-hidden bg-transparent font-serif text-xl font-light leading-[1.3] text-foreground outline-none placeholder:text-muted-foreground/60"
          />
          <p className={`mt-2 leading-snug text-balance ${FACTS}`}>
            {dish?.title}
            {!editingCook && <span className="block">Today</span>}
          </p>
          {photos.length > 1 && (
            <div className="mt-3 flex gap-1.5">
              {photos.slice(1).map((photo) => (
                <button key={photo.id} type="button" onClick={() => putFirst(photo.id)} aria-label="Put this photo on the plate" className="relative size-10 overflow-hidden rounded-full bg-secondary">
                  <Image src={photo.preview} alt="" fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 px-6 pt-4">
        <div className="flex gap-6 whitespace-nowrap">
          {photos.length < MAX_COOK_PHOTOS && (
            <button type="button" onClick={() => openGalleryPicker()} className={`h-11 ${photos[0] ? 'text-[15px] font-light text-muted-foreground' : 'text-[15px] text-foreground'}`}>{photos[0] ? 'Add another' : 'Use your photo'}</button>
          )}
          {photos[0] && <button type="button" onClick={() => removePhoto(photos[0].id)} className="h-11 text-[15px] font-light text-muted-foreground">Remove photo</button>}
          {canManageCoOwner && !showCoOwnerPicker && coOwners.length < MAX_CO_OWNERS && (
            <button type="button" onClick={() => setShowCoOwnerPicker(true)} className="h-11 text-[15px] font-light text-muted-foreground">Add a friend</button>
          )}
        </div>

        {coOwners.length > 0 &&
          coOwners.map((coOwner) => (
            <div
              key={coOwner.id}
              className="flex items-center gap-2.5"
            >
              <div className="relative size-8 shrink-0 overflow-hidden rounded-full bg-secondary">
                {coOwner.image && (
                  <Image src={coOwner.image} alt={coOwner.name} fill className="object-cover" />
                )}
              </div>
              <p className="min-w-0 flex-1 truncate text-sm text-foreground">
                Cooked with {coOwner.name}
              </p>
              {canManageCoOwner && (
                <button
                  type="button"
                  onClick={() =>
                    setCoOwners((current) => current.filter((c) => c.id !== coOwner.id))
                  }
                  aria-label="Remove collaborator"
                  className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          ))}

        {!canManageCoOwner ? null : coOwners.length >= MAX_CO_OWNERS ? (
          <p className="text-xs text-muted-foreground">
            You can cook with at most {MAX_CO_OWNERS} people.
          </p>
        ) : showCoOwnerPicker ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center border-b border-border pb-2 focus-within:border-foreground">
              <input
                autoFocus
                value={coOwnerQuery}
                onChange={(e) => setCoOwnerQuery(e.target.value)}
                placeholder="Who did you cook with?"
                className="w-full min-w-0 bg-transparent text-[15px] font-light text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>

            {coOwnerSearching ? (
              <p className="px-1 py-1.5 text-xs text-muted-foreground">Searching…</p>
            ) : coOwnerResults.length > 0 ? (
              <ul className="flex flex-col">
                {coOwnerResults.map((profile) => (
                  <li key={profile.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setCoOwners((current) => [...current, profile])
                        setShowCoOwnerPicker(false)
                        setCoOwnerQuery('')
                        setCoOwnerResults([])
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-1 py-2 text-left hover:bg-secondary"
                    >
                      <div className="relative size-8 shrink-0 overflow-hidden rounded-full bg-secondary">
                        {profile.image && (
                          <Image src={profile.image} alt={profile.name} fill className="object-cover" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm text-foreground">{profile.name}</p>
                        {profile.handle && (
                          <p className="truncate text-xs text-muted-foreground">@{profile.handle}</p>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            ) : coOwnerQuery.trim() ? (
              <p className="px-1 py-1.5 text-xs text-muted-foreground">No one found.</p>
            ) : null}
          </div>
        ) : null}

        {error && (
          <p className="text-xs text-destructive">{error}</p>
        )}

        <div className="flex justify-end">
          <button type="button" onClick={handleSubmit} disabled={saving} className="flex h-12 items-center gap-1.5 text-[15px] text-foreground disabled:opacity-50">
            {saving ? 'Saving' : editingCook ? 'Save' : 'Add to your calendar'}
            <ArrowRight size={16} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}
