'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Camera, Repeat, Users, X } from 'lucide-react'

import BottomSheet from '@/components/bottom-sheet'
import { createClient } from '@/lib/supabase/client'
import { searchProfiles, type SearchedProfile } from '@/lib/collab'

const TITLE_MAX = 40
const DESCRIPTION_MAX = 150
const MAX_INVITEES = 10

export type CreateClubPayload = {
  title: string
  description: string
  imageFile: File | null
  invitees: SearchedProfile[]
}

type Props = {
  open: boolean
  onClose: () => void
  onCreate: (club: CreateClubPayload) => void
  userId: string
  submitting?: boolean
}

export default function CreateClubSheet({ open, onClose, onCreate, userId, submitting = false }: Props) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [invitees, setInvitees] = useState<SearchedProfile[]>([])
  const [showInvitePicker, setShowInvitePicker] = useState(false)
  const [inviteQuery, setInviteQuery] = useState('')
  const [inviteResults, setInviteResults] = useState<SearchedProfile[]>([])
  const [searchingInvitees, setSearchingInvitees] = useState(false)

  const canCreate = title.trim().length > 0 && !submitting

  // Resets whenever the sheet transitions to closed, regardless of how
  // it closed — a successful create closes it programmatically from the
  // parent (setCreateSheetOpen(false) in explore-category-grid.tsx),
  // which never goes through a swipe-to-dismiss/onClose path, so this
  // can't be keyed off a specific close handler; it has to watch `open`
  // itself. The delay lets the close animation finish before fields
  // clear, so it doesn't flash empty behind the outgoing sheet.
  useEffect(() => {
    if (open) return
    const timeout = setTimeout(() => {
      setTitle('')
      setDescription('')
      setImageFile(null)
      setImagePreview(null)
      setInvitees([])
      setShowInvitePicker(false)
      setInviteQuery('')
      setInviteResults([])
    }, 300)
    return () => clearTimeout(timeout)
  }, [open])

  // Debounced the same way recipe-form/recipe-collab-picker.tsx does —
  // searches as you type without firing a query on every keystroke.
  useEffect(() => {
    if (!showInvitePicker) return
    const trimmed = inviteQuery.trim()
    if (!trimmed) {
      setInviteResults([])
      return
    }

    setSearchingInvitees(true)
    const timeout = setTimeout(async () => {
      const supabase = createClient()
      const found = await searchProfiles(supabase, trimmed, [userId, ...invitees.map((i) => i.id)])
      setInviteResults(found)
      setSearchingInvitees(false)
    }, 300)

    return () => clearTimeout(timeout)
  }, [inviteQuery, showInvitePicker, userId, invitees])

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  function addInvitee(profile: SearchedProfile) {
    setInvitees((prev) => [...prev, profile])
    setShowInvitePicker(false)
    setInviteQuery('')
    setInviteResults([])
  }

  function removeInvitee(id: string) {
    setInvitees((prev) => prev.filter((p) => p.id !== id))
  }

  function handleCreate() {
    if (!canCreate) return
    onCreate({ title: title.trim(), description: description.trim(), imageFile, invitees })
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Create a club"
      fullHeight
      footer={
        <button
          type="button"
          onClick={handleCreate}
          disabled={!canCreate}
          className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
        >
          {submitting ? 'Creating…' : 'Create club'}
        </button>
      }
    >
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        aria-label={imagePreview ? 'Change club photo' : 'Add a club photo'}
        className="relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl bg-secondary text-muted-foreground"
      >
        {imagePreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imagePreview} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <>
            <Camera size={24} />
            <span className="text-sm font-medium">Add a club photo</span>
            <span className="text-xs text-muted-foreground/70">Optional</span>
          </>
        )}

        {imagePreview && (
          <span className="absolute right-2 top-2 flex size-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur">
            <Repeat size={16} />
          </span>
        )}
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
      />

      <div className="mt-4">
        <div className="flex items-center justify-between">
          <label htmlFor="club-title" className="text-xs font-medium text-muted-foreground">
            Club name
          </label>
          <span className="text-xs text-muted-foreground/70">
            {title.length}/{TITLE_MAX}
          </span>
        </div>
        <input
          id="club-title"
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))}
          placeholder="College meal prep"
          className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground/50 focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between">
          <label htmlFor="club-description" className="text-xs font-medium text-muted-foreground">
            Description
          </label>
          <span className="text-xs text-muted-foreground/70">
            {description.length}/{DESCRIPTION_MAX}
          </span>
        </div>
        <textarea
          id="club-description"
          value={description}
          onChange={(e) => setDescription(e.target.value.slice(0, DESCRIPTION_MAX))}
          placeholder="What's this club about?"
          rows={3}
          className="mt-1 w-full resize-none rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground/50 focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </div>

      <div className="mt-4">
        <p className="text-xs font-medium text-muted-foreground">Invite people</p>

        <div className="mt-1.5 flex flex-col gap-2">
          {invitees.map((profile) => (
            <div
              key={profile.id}
              className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5"
            >
              <div className="relative size-8 shrink-0 overflow-hidden rounded-full bg-secondary">
                {profile.image && <Image src={profile.image} alt={profile.name} fill className="object-cover" />}
              </div>
              <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{profile.name}</p>
              <button
                type="button"
                onClick={() => removeInvitee(profile.id)}
                aria-label={`Remove ${profile.name}`}
                className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-secondary"
              >
                <X size={14} />
              </button>
            </div>
          ))}

          {showInvitePicker ? (
            <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
              <div className="flex items-center rounded-lg bg-secondary px-2.5 py-2">
                <input
                  autoFocus
                  value={inviteQuery}
                  onChange={(e) => setInviteQuery(e.target.value)}
                  placeholder="Search by name or handle"
                  className="w-full min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
              </div>

              {searchingInvitees ? (
                <p className="px-1 py-1.5 text-xs text-muted-foreground">Searching…</p>
              ) : inviteResults.length > 0 ? (
                <ul className="flex flex-col">
                  {inviteResults.map((profile) => (
                    <li key={profile.id}>
                      <button
                        type="button"
                        onClick={() => addInvitee(profile)}
                        className="flex w-full items-center gap-2.5 rounded-lg px-1 py-2 text-left hover:bg-secondary"
                      >
                        <div className="relative size-8 shrink-0 overflow-hidden rounded-full bg-secondary">
                          {profile.image && (
                            <Image src={profile.image} alt={profile.name} fill className="object-cover" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm text-foreground">{profile.name}</p>
                          {profile.handle && <p className="truncate text-xs text-muted-foreground">@{profile.handle}</p>}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : inviteQuery.trim() ? (
                <p className="px-1 py-1.5 text-xs text-muted-foreground">No one found.</p>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  setShowInvitePicker(false)
                  setInviteQuery('')
                  setInviteResults([])
                }}
                className="self-start text-xs font-medium text-muted-foreground"
              >
                Cancel
              </button>
            </div>
          ) : (
            invitees.length < MAX_INVITEES && (
              <button
                type="button"
                onClick={() => setShowInvitePicker(true)}
                className="flex items-center gap-2.5 rounded-xl border border-dashed border-border px-3 py-2.5 text-left text-muted-foreground"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
                  <Users size={15} />
                </span>
                <span className="text-sm font-medium">Invite people</span>
              </button>
            )
          )}
        </div>
      </div>
    </BottomSheet>
  )
}
