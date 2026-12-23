'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import {
  inviteRecipeCoOwner,
  leaveRecipeCollaboration,
  listRecipeCoOwners,
  searchProfiles,
  MAX_CO_OWNERS,
  type CoOwnerRow,
  type SearchedProfile,
} from '@/lib/collab'

type Props = {
  /** Present in edit mode — the component manages everything itself
   * (fetches current co-owners, sends invites immediately, can remove
   * an existing collaborator). Absent in create mode, since the
   * recipe doesn't exist yet to attach an invite to; the picker just
   * reports the selection upward via onSelectionChange, and
   * create-recipe-form.tsx sends the actual invites right after the
   * recipe is inserted and has a real id. */
  recipeId?: string
  userId: string
  /** Only used in create mode (no recipeId) — the full list of people
   * to invite once the recipe saves. Ignored in edit mode. */
  onSelectionChange?: (profiles: SearchedProfile[]) => void
}

/** "Invite co-owners" — self-contained rather than threaded through
 * CreateRecipeFormProps/initialRecipe, since that type is constructed
 * in several places and this only needs to exist for one row on the
 * form. Supports up to MAX_CO_OWNERS co-owners; each is invited and
 * responds independently. In edit mode, fetches the recipe's current
 * collaborators itself on mount rather than relying on whatever the
 * form was initialized with, so it stays correct even if the form has
 * been open a while. In create mode, it's just a selector — see
 * onSelectionChange above for why the actual invites can't be sent
 * from in here. */
export default function RecipeCollabPicker({ recipeId, userId, onSelectionChange }: Props) {
  const isCreateMode = !recipeId
  const [loading, setLoading] = useState(!isCreateMode)
  // In create mode, these are just local selections with an implicit
  // 'pending' status (nothing has actually been invited yet).
  const [coOwners, setCoOwners] = useState<CoOwnerRow[]>([])
  const [showPicker, setShowPicker] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchedProfile[]>([])
  const [searching, setSearching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isCreateMode) return
    let cancelled = false

    async function load() {
      const supabase = createClient()
      const rows = await listRecipeCoOwners(supabase, recipeId)
      if (cancelled) return
      setCoOwners(rows)
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [recipeId, isCreateMode])

  useEffect(() => {
    if (!showPicker) return
    const trimmed = query.trim()
    if (!trimmed) {
      setResults([])
      return
    }

    setSearching(true)
    const timeout = setTimeout(async () => {
      const supabase = createClient()
      const found = await searchProfiles(supabase, trimmed, [
        userId,
        ...coOwners.map((c) => c.userId),
      ])
      setResults(found)
      setSearching(false)
    }, 300)

    return () => clearTimeout(timeout)
  }, [query, showPicker, userId, coOwners])

  const atCap = coOwners.length >= MAX_CO_OWNERS

  async function handleInvite(profile: SearchedProfile) {
    if (isCreateMode) {
      const next = [
        ...coOwners,
        { id: profile.id, userId: profile.id, name: profile.name, image: profile.image, status: 'pending' as const, invitedBy: userId },
      ]
      setCoOwners(next)
      setShowPicker(false)
      setQuery('')
      setResults([])
      onSelectionChange?.(next.map((c) => ({ id: c.userId, name: c.name, image: c.image })))
      return
    }

    setSaving(true)
    setError(null)
    const supabase = createClient()
    const { error: inviteError } = await inviteRecipeCoOwner(supabase, {
      recipeId: recipeId!,
      actorId: userId,
      inviteeId: profile.id,
    })
    setSaving(false)

    if (inviteError) {
      console.error('Failed to send recipe collab invite:', inviteError)
      setError(inviteError.message ?? 'Could not send the invite. Please try again.')
      return
    }

    setCoOwners((current) => [
      ...current,
      { id: profile.id, userId: profile.id, name: profile.name, image: profile.image, status: 'pending', invitedBy: userId },
    ])
    setShowPicker(false)
    setQuery('')
    setResults([])
  }

  async function handleRemove(targetUserId: string) {
    if (isCreateMode) {
      const next = coOwners.filter((c) => c.userId !== targetUserId)
      setCoOwners(next)
      onSelectionChange?.(next.map((c) => ({ id: c.userId, name: c.name, image: c.image })))
      return
    }

    setSaving(true)
    setError(null)
    const supabase = createClient()
    const { error: removeError } = await leaveRecipeCollaboration(supabase, {
      recipeId: recipeId!,
      coOwnerId: targetUserId,
    })
    setSaving(false)

    if (removeError) {
      console.error('Failed to remove recipe collaborator:', removeError)
      setError('Could not remove the collaborator. Please try again.')
      return
    }

    setCoOwners((current) => current.filter((c) => c.userId !== targetUserId))
  }

  if (loading) return null

  const word = 'h-11 shrink-0 text-[15px] font-light text-muted-foreground disabled:opacity-50'
  const face = (person: { name: string; image: string | null }, size: string) => (
    <span className={`relative ${size} shrink-0 overflow-hidden rounded-full bg-secondary`}>{person.image && <Image src={person.image} alt="" fill className="object-cover" />}</span>
  )

  return (
    <div>
      {coOwners.map((coOwner) => (
        <div key={coOwner.userId} className="flex items-center gap-2">
          {face(coOwner, 'size-6')}
          <p className="min-w-0 flex-1 truncate text-[15px] font-light text-foreground">
            {coOwner.name}{coOwner.status === 'pending' && <span className="text-muted-foreground"> will be asked</span>}
          </p>
          <button type="button" onClick={() => handleRemove(coOwner.userId)} disabled={saving} className={word}>remove</button>
        </div>
      ))}

      {showPicker ? (
        <div>
          <div className="flex items-center border-b border-border focus-within:border-foreground">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Whose recipe is it too?"
              aria-label="Find a cook"
              className="h-11 min-w-0 flex-1 bg-transparent text-[15px] font-light text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button type="button" onClick={() => { setShowPicker(false); setQuery(''); setResults([]) }} className={word}>cancel</button>
          </div>
          {results.map((profile) => (
            <button key={profile.id} type="button" onClick={() => handleInvite(profile)} disabled={saving} className="flex w-full items-center gap-3 py-2 text-left">
              {face(profile, 'size-9')}
              <span className="min-w-0">
                <span className="block truncate text-[15px] text-foreground">{profile.name}</span>
                {profile.handle && <span className="block truncate text-sm font-light text-muted-foreground">@{profile.handle.replace(/^@/, '')}</span>}
              </span>
            </button>
          ))}
          {!searching && query.trim() && results.length === 0 && <p className="py-2 text-[15px] font-light text-muted-foreground">No one by that name.</p>}
        </div>
      ) : (
        !atCap && <button type="button" onClick={() => setShowPicker(true)} className={word}>Made it with someone?</button>
      )}

      {error && <p role="alert" className="text-sm font-light text-destructive">{error}</p>}
    </div>
  )
}
