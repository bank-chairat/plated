'use client'

import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  Info,
  UserPlus,
  LogOut,
  Pencil,
  Trash2,
  Camera,
  Repeat,
} from 'lucide-react'

import BottomSheet from '@/components/bottom-sheet'
import { createClient } from '@/lib/supabase/client'
import { useAppToast } from '@/components/app-toast'

import ClubInvitePeopleSheet from '@/components/club-invite-people-sheet'

type Club = {
  id: string
  slug: string
  title: string
  description: string
  image: string | null
  member_count: number
  created_by: string
  created_at: string
  creator: {
    id: string
    name: string
    image: string | null
  }
}

type Props = {
  open: boolean
  club: Club
  viewerId: string
  isOwner: boolean
  isMember: boolean
  onClose: () => void
  onLeftClub: () => void
  onClubUpdated: () => void
  onClubDeleted: () => void
}

type Sheet =
  | null
  | 'info'
  | 'invite'
  | 'leave'
  | 'edit'
  | 'delete'

function formatCreatedDate(
  dateString: string,
) {
  return new Date(
    dateString,
  ).toLocaleDateString(
    undefined,
    {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    },
  )
}

export default function ClubOptionsSheets({
  open,
  club,
  viewerId,
  isOwner,
  isMember,
  onClose,
  onLeftClub,
  onClubUpdated,
  onClubDeleted,
}: Props) {
  const { showToast } =
    useAppToast()

  const [sheet, setSheet] =
    useState<Sheet>(null)

  const [title, setTitle] =
    useState(club.title)

  const [
    description,
    setDescription,
  ] = useState(
    club.description,
  )

  const [saving, setSaving] =
    useState(false)

  // imagePreview drives both display and what gets saved: null means
  // "no photo" whether that's because there never was one or the user
  // just removed it — either way handleEditClub writes that as the
  // final value, no separate "removed" flag needed. imageFile is only
  // set when a *new* file was picked and needs uploading; if it's
  // null but imagePreview still holds the club's existing URL, that
  // URL is reused as-is.
  const [imageFile, setImageFile] =
    useState<File | null>(null)
  const [imagePreview, setImagePreview] =
    useState<string | null>(club.image)
  const editImageInputRef =
    useRef<HTMLInputElement>(null)

  const [leaving, setLeaving] =
    useState(false)

  const [deleting, setDeleting] =
    useState(false)

  useEffect(() => {
    if (!open) {
      setSheet(null)
      return
    }

    setTitle(club.title)
    setDescription(
      club.description,
    )
    setImageFile(null)
    setImagePreview(club.image)
  }, [
    open,
    club.title,
    club.description,
    club.image,
  ])

  function closeAll() {
    setSheet(null)
    onClose()
  }

  async function handleLeaveClub() {
    if (
      !isMember ||
      isOwner ||
      leaving
    ) {
      return
    }

    setLeaving(true)

    const supabase =
      createClient()

    const { error } =
      await supabase
        .from('club_members')
        .delete()
        .eq(
          'club_id',
          club.id,
        )
        .eq(
          'user_id',
          viewerId,
        )

    setLeaving(false)

    if (error) {
      console.error(
        'Failed to leave club:',
        error,
      )

      showToast(
        'Could not leave the club — try again.',
      )

      return
    }

    closeAll()
    showToast('Left club')
    onLeftClub()
  }

  async function handleEditClub() {
    const nextTitle =
      title.trim()

    const nextDescription =
      description.trim()

    if (
      !isOwner ||
      !nextTitle ||
      saving
    ) {
      return
    }

    setSaving(true)

    const supabase =
      createClient()

    // Same club-images bucket/path convention as create-club-sheet.tsx.
    // imageFile is only set when a new file was picked; otherwise
    // imagePreview (the club's existing URL, or null if removed) is
    // reused as-is.
    let nextImage = imagePreview
    if (imageFile) {
      const path = `${viewerId}/${Date.now()}-${imageFile.name}`
      const { error: uploadError } =
        await supabase.storage
          .from('club-images')
          .upload(path, imageFile, {
            upsert: true,
            contentType: imageFile.type,
          })

      if (uploadError) {
        console.error(
          'Failed to upload club image:',
          uploadError,
        )
        setSaving(false)
        showToast(
          'Could not upload that photo — try again.',
        )
        return
      }

      const { data: publicUrlData } =
        supabase.storage
          .from('club-images')
          .getPublicUrl(path)
      nextImage = publicUrlData.publicUrl
    }

    const { error } =
      await supabase
        .from('clubs')
        .update({
          title:
            nextTitle,
          description:
            nextDescription,
          image: nextImage,
        })
        .eq('id', club.id)
        .eq(
          'created_by',
          viewerId,
        )

    setSaving(false)

    if (error) {
      console.error(
        'Failed to edit club:',
        error,
      )

      showToast(
        'Could not save changes — try again.',
      )

      return
    }

    closeAll()
    showToast('Club updated')
    onClubUpdated()
  }

  async function handleDeleteClub() {
    if (
      !isOwner ||
      deleting
    ) {
      return
    }

    setDeleting(true)

    const supabase =
      createClient()

    const { error } =
      await supabase
        .from('clubs')
        .delete()
        .eq('id', club.id)
        .eq(
          'created_by',
          viewerId,
        )

    setDeleting(false)

    if (error) {
      console.error(
        'Failed to delete club:',
        error,
      )

      showToast(
        'Could not delete club — try again.',
      )

      return
    }

    closeAll()
    showToast('Club deleted')
    onClubDeleted()
  }

  return (
    <>
      {/* Main options */}
      <BottomSheet
        open={
          open &&
          sheet === null
        }
        onClose={onClose}
        minHeightVh={0}
      >
        <div className="flex flex-col py-1">
          <button
            type="button"
            onClick={() =>
              setSheet('info')
            }
            className="flex items-center gap-3 rounded-xl px-2 py-3 text-left"
          >
            <Info size={19} />

            <span className="text-sm font-normal text-foreground">
              Info
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setSheet(
                'invite',
              )
            }
            className="flex items-center gap-3 rounded-xl px-2 py-3 text-left"
          >
            <UserPlus
              size={19}
            />

            <span className="text-sm font-normal text-foreground">
              Invite People
            </span>
          </button>

          {!isOwner &&
            isMember && (
              <button
                type="button"
                onClick={() =>
                  setSheet(
                    'leave',
                  )
                }
                className="flex items-center gap-3 rounded-xl px-2 py-3 text-left"
              >
                <LogOut
                  size={19}
                />

                <span className="text-sm font-normal text-foreground">
                  Leave club
                </span>
              </button>
            )}

          {isOwner && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSheet(
                    'edit',
                  )
                }
                className="flex items-center gap-3 rounded-xl px-2 py-3 text-left"
              >
                <Pencil
                  size={19}
                />

                <span className="text-sm font-normal text-foreground">
                  Edit club
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSheet(
                    'delete',
                  )
                }
                className="flex items-center gap-3 rounded-xl px-2 py-3 text-left"
              >
                <Trash2
                  size={19}
                />

                <span className="text-sm font-normal text-foreground">
                  Delete club
                </span>
              </button>
            </>
          )}
        </div>
      </BottomSheet>

      {/* Club info */}
      <BottomSheet
        open={
          open &&
          sheet === 'info'
        }
        onClose={() =>
          setSheet(null)
        }
        title="Club info"
        minHeightVh={0}
        zIndexBase={70}
      >
        <div className="space-y-5 pb-2">
          {/* Basic info */}
          <div>
            <p className="text-xs text-muted-foreground">
              Name
            </p>

            <p className="mt-1 text-sm font-normal text-foreground">
              {club.title}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">
              Description
            </p>

            <p className="mt-1 whitespace-pre-wrap text-sm font-normal leading-relaxed text-foreground">
              {club.description ||
                'No description'}
            </p>
          </div>

          {/* Creator */}
          <div>
            <p className="text-xs text-muted-foreground">
              Created by
            </p>

            <div className="mt-2 flex items-center gap-2">
              <div className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
                {club.creator
                  .image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={
                      club
                        .creator
                        .image
                    }
                    alt=""
                    className="absolute inset-0 size-full object-cover"
                  />
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    {club.creator.name?.[0]?.toUpperCase()}
                  </span>
                )}
              </div>

              <span className="text-sm font-normal text-foreground">
                {
                  club.creator
                    .name
                }
              </span>
            </div>
          </div>

          {/* Date */}
          <div>
            <p className="text-xs text-muted-foreground">
              Created
            </p>

            <p className="mt-1 text-sm font-normal text-foreground">
              {formatCreatedDate(
                club.created_at,
              )}
            </p>
          </div>

          {/* Members */}
          <div>
            <p className="text-xs text-muted-foreground">
              Members
            </p>

            <p className="mt-1 text-sm font-normal text-foreground">
              {club.member_count}
            </p>
          </div>

          {/* Slug */}
          <div>
            <p className="text-xs text-muted-foreground">
              Club ID
            </p>

            <p className="mt-1 break-all text-sm font-normal text-foreground">
              {club.slug}
            </p>
          </div>
        </div>
      </BottomSheet>

      {/* Invite */}
      <ClubInvitePeopleSheet
        open={open && sheet === 'invite'}
        clubId={club.id}
        viewerId={viewerId}
        onClose={() => setSheet(null)}
      />

      {/* Leave */}
      <BottomSheet
        open={
          open &&
          sheet === 'leave'
        }
        onClose={() =>
          setSheet(null)
        }
        title="Leave club?"
        minHeightVh={0}
        zIndexBase={70}
      >
        <div className="text-center">
          <p className="text-sm font-normal text-muted-foreground">
            You can join this club again later.
          </p>

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() =>
                setSheet(null)
              }
              disabled={
                leaving
              }
              className="flex-1 rounded-xl bg-secondary py-3 text-sm font-normal text-secondary-foreground"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={
                handleLeaveClub
              }
              disabled={
                leaving
              }
              className="flex-1 rounded-xl bg-foreground py-3 text-sm font-normal text-background disabled:opacity-40"
            >
              {leaving
                ? 'Leaving…'
                : 'Leave'}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Edit */}
      <BottomSheet
        open={
          open &&
          sheet === 'edit'
        }
        onClose={() =>
          setSheet(null)
        }
        title="Edit club"
        fullHeight
        zIndexBase={70}
        footer={
          <button
            type="button"
            onClick={
              handleEditClub
            }
            disabled={
              !title.trim() ||
              saving
            }
            className="w-full rounded-xl bg-primary py-3 text-sm font-normal text-primary-foreground transition-opacity disabled:opacity-40"
          >
            {saving
              ? 'Saving…'
              : 'Save'}
          </button>
        }
      >
        {/* Same aspect-[4/3] big-box picker as create-club-sheet.tsx —
           tap-anywhere to change, small X to remove entirely (imagePreview
           becomes null, saved as such — see handleEditClub). */}
        {/* Photo container is no longer itself a giant "change" button —
           with a real Trash button now sitting next to Repeat, nesting
           both inside one outer button wasn't an option (invalid HTML),
           so each icon is its own independent control instead. Empty
           state keeps the old tap-anywhere behavior since there's
           nothing to remove yet. */}
        {imagePreview ? (
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-secondary">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imagePreview} alt="" className="absolute inset-0 size-full object-cover" />

            <div className="absolute right-2 top-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => editImageInputRef.current?.click()}
                aria-label="Change club photo"
                className="flex size-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur"
              >
                <Repeat size={16} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setImageFile(null)
                  setImagePreview(null)
                }}
                aria-label="Remove club photo"
                className="flex size-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => editImageInputRef.current?.click()}
            aria-label="Add a club photo"
            className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl bg-secondary text-muted-foreground"
          >
            <Camera size={24} />
            <span className="text-sm font-medium">Add a club photo</span>
            <span className="text-xs text-muted-foreground/70">Optional</span>
          </button>
        )}

        <input
          ref={editImageInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            setImageFile(file)
            setImagePreview(URL.createObjectURL(file))
          }}
          className="hidden"
        />

        <div className="mt-4">
          <label
            htmlFor="edit-club-title"
            className="text-xs font-normal text-muted-foreground"
          >
            Club name
          </label>

          <input
            id="edit-club-title"
            value={title}
            onChange={(e) =>
              setTitle(
                e.target.value.slice(
                  0,
                  100,
                ),
              )
            }
            className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </div>

        <div className="mt-4">
          <label
            htmlFor="edit-club-description"
            className="text-xs font-normal text-muted-foreground"
          >
            Description
          </label>

          <textarea
            id="edit-club-description"
            value={
              description
            }
            onChange={(e) =>
              setDescription(
                e.target.value.slice(
                  0,
                  300,
                ),
              )
            }
            rows={4}
            className="mt-1 w-full resize-none rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </div>
      </BottomSheet>

      {/* Delete */}
      <BottomSheet
        open={
          open &&
          sheet === 'delete'
        }
        onClose={() =>
          setSheet(null)
        }
        title="Delete club?"
        minHeightVh={0}
        zIndexBase={70}
      >
        <div className="text-center">
          <p className="text-sm font-normal text-muted-foreground">
            This will permanently delete the club and its posts.
          </p>

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() =>
                setSheet(null)
              }
              disabled={
                deleting
              }
              className="flex-1 rounded-xl bg-secondary py-3 text-sm font-normal text-secondary-foreground"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={
                handleDeleteClub
              }
              disabled={
                deleting
              }
              className="flex-1 rounded-xl bg-foreground py-3 text-sm font-normal text-background disabled:opacity-40"
            >
              {deleting
                ? 'Deleting…'
                : 'Delete'}
            </button>
          </div>
        </div>
      </BottomSheet>
    </>
  )
}
