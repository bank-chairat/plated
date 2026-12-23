'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { motion } from 'framer-motion'
import { MoreHorizontal } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import BottomSheet from '@/components/bottom-sheet'
import { FACTS } from '@/components/recipe-parts'
import MadeItSheet from '@/components/made-it-sheet'
import { RateWithNoteForm } from '@/components/recipe-reviews-section'
import {
  hideActivityEvent,
  loadProfileActivity,
  unhideActivityEvent,
  type ActivityEvent,
} from '@/lib/activity-feed'
import { leaveCookCollaboration, joinNames } from '@/lib/collab'

type Props = {
  profileUserId: string
  /** Only the profile owner gets the hide/unhide affordance — visitors
   * just see a clean feed with no indication anything's missing. */
  isOwn: boolean
  /** Opens the given recipe in the existing recipe bottom sheet instead
   * of navigating to a new page. */
  onOpenRecipe: (recipeId: string) => void
  /** 'private' shows the inverse set of events — everything hidden
   * from the public feed — with an Unhide action instead of Hide.
   * Otherwise identical: same layout, same photo galleries, same
   * rating stamps. The Private and Activity tabs are meant to be the
   * same feed with an inverted filter, not two different UIs, so this
   * one prop is the entire difference rather than a parallel
   * component. */
  mode?: 'public' | 'private'
}

function formatRelativeTime(dateString: string) {
  const diffMs = Date.now() - new Date(dateString).getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 7) return `${diffDay}d ago`
  const diffWeek = Math.floor(diffDay / 7)
  if (diffWeek < 5) return `${diffWeek}w ago`
  const diffMonth = Math.floor(diffDay / 30)
  if (diffMonth < 12) return `${diffMonth}mo ago`
  return `${Math.floor(diffDay / 365)}y ago`
}

/** "1st", "2nd", "3rd", "4th"... standard ordinal-suffix rules, with
 * the 11th/12th/13th exception (not "11st"). */
function ordinal(n: number): string {
  const v = n % 100
  if (v >= 11 && v <= 13) return `${n}th`
  switch (n % 10) {
    case 1: return `${n}st`
    case 2: return `${n}nd`
    case 3: return `${n}rd`
    default: return `${n}th`
  }
}

function wordsOf(event: ActivityEvent) {
  return (event.type === 'reviewed' ? event.comment : event.type === 'cooked' ? event.cookNote : null) ?? ''
}

function eventHeadline(event: ActivityEvent) {
  if (event.type === 'cooked') {
    const withWho = event.coOwners.length > 0 ? (
      <span className="text-muted-foreground">
        {' '}
        with {joinNames(event.coOwners.map((c) => c.name))}
      </span>
    ) : null

    if (event.timesCooked <= 1) return <>Cooked it{withWho}</>
    if (event.timesCooked === 2) return <>Cooked it again{withWho}</>
    return (
      <>
        Cooked it
        <span className="text-muted-foreground">
          {' '}
          for the {ordinal(event.timesCooked)} time
        </span>
        {withWho}
      </>
    )
  }

  if (event.type === 'reviewed') {
    return <>Left a tip</>
  }

  return (
    <>
      Earned <span>{event.label}</span>
    </>
  )
}

/** Which underlying event_type + event_id a hide action should be
 * recorded against — matches the collapsing rules in
 * lib/activity-feed.ts (a cook is hidden by recipe, not by individual
 * cook row). */
function hideTarget(event: ActivityEvent): {
  eventType: 'cooked' | 'reviewed' | 'badge'
  eventId: string
} {
  if (event.type === 'cooked') {
    return { eventType: 'cooked', eventId: event.recipeId }
  }
  if (event.type === 'reviewed') {
    return { eventType: 'reviewed', eventId: event.id.replace('reviewed:', '') }
  }
  return { eventType: 'badge', eventId: event.id.replace('badge:', '') }
}

export default function ProfileActivityFeed({
  profileUserId,
  isOwn,
  onOpenRecipe,
  mode = 'public',
}: Props) {
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [hiddenRowIdByEventId, setHiddenRowIdByEventId] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [editTarget, setEditTarget] = useState<ActivityEvent | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ActivityEvent | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setEvents([])
    setOpenMenuId(null)

    async function load() {
      const supabase = createClient()
      const result = await loadProfileActivity(
        supabase,
        profileUserId,
        undefined,
        mode === 'private',
      )
      if (cancelled) return
      setEvents(result.events)
      setHasMore(result.hasMore)
      setHiddenRowIdByEventId((current) => ({ ...current, ...result.hiddenRowIdByEventId }))
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [profileUserId, mode])

  async function handleLoadMore() {
    if (loadingMore || events.length === 0) return
    setLoadingMore(true)
    const supabase = createClient()
    const lastEvent = events[events.length - 1]
    const result = await loadProfileActivity(
      supabase,
      profileUserId,
      lastEvent.createdAt,
      mode === 'private',
    )
    setEvents((current) => [...current, ...result.events])
    setHasMore(result.hasMore)
    setHiddenRowIdByEventId((current) => ({ ...current, ...result.hiddenRowIdByEventId }))
    setLoadingMore(false)
  }

  async function handleHide(event: ActivityEvent) {
    setOpenMenuId(null)
    setError(null)
    // Optimistic — pull it from the list immediately rather than
    // waiting on the round trip.
    setEvents((current) => current.filter((e) => e.id !== event.id))

    const supabase = createClient()
    const target = hideTarget(event)
    const { error: hideError } = await hideActivityEvent(
      supabase,
      profileUserId,
      target.eventType,
      target.eventId,
    )

    if (hideError) {
      console.error('Failed to hide activity event:', hideError)
      setError('Could not hide that. Please try again.')
      // Put it back — the optimistic removal didn't stick.
      setEvents((current) =>
        [...current, event].sort((a, b) =>
          a.createdAt < b.createdAt ? 1 : -1,
        ),
      )
    }
  }

  async function handleUnhide(event: ActivityEvent) {
    setOpenMenuId(null)
    setError(null)
    const hiddenRowId = hiddenRowIdByEventId[event.id]
    if (!hiddenRowId) return

    setEvents((current) => current.filter((e) => e.id !== event.id))

    const supabase = createClient()
    const { error: unhideError } = await unhideActivityEvent(supabase, hiddenRowId)

    if (unhideError) {
      console.error('Failed to unhide activity event:', unhideError)
      setError('Could not unhide that. Please try again.')
      setEvents((current) =>
        [...current, event].sort((a, b) =>
          a.createdAt < b.createdAt ? 1 : -1,
        ),
      )
    }
  }

  async function handleDelete() {
    if (!deleteTarget || deleting) return
    const event = deleteTarget
    setDeleting(true)
    setError(null)

    const supabase = createClient()
    let deleteError: { message: string } | null = null

    // Deleting is a real, permanent removal of the underlying row(s) —
    // distinct from hide, which is purely cosmetic (see the migration
    // comment in add_activity_feed.sql). A "cooked" entry can represent
    // several collapsed cook-log rows (see the collapsing logic in
    // lib/activity-feed.ts), so deleting it clears your whole cook
    // history for that recipe, not just the most recent log — there's
    // no "which one" to ask about once they're collapsed into one card.
    //
    // A joint cook is asymmetric on purpose (see
    // add_joint_cooked_posts.sql): the original owner can delete the
    // whole thing, but a co-owner can only remove themselves — the
    // owner's post has to survive that, so it's a different operation
    // entirely (an update that unlinks them), not a delete.
    if (event.type === 'cooked' && event.viewerIsCoOwner) {
      const { error: err } = await leaveCookCollaboration(supabase, {
        cookId: event.cookRowId,
        coOwnerId: profileUserId,
      })
      deleteError = err
    } else if (event.type === 'cooked') {
      const { error: err } = await supabase
        .from('recipe_cooks')
        .delete()
        .eq('user_id', profileUserId)
        .eq('recipe_id', event.recipeId)
      deleteError = err
    } else if (event.type === 'reviewed') {
      const { error: err } = await supabase
        .from('reviews')
        .delete()
        .eq('id', event.id.replace('reviewed:', ''))
      deleteError = err
    } else {
      const { error: err } = await supabase
        .from('user_badges')
        .delete()
        .eq('id', event.id.replace('badge:', ''))
      deleteError = err
    }

    setDeleting(false)

    if (deleteError) {
      console.error('Failed to delete activity event:', deleteError)
      setError('Could not delete that. Please try again.')
      return
    }

    setEvents((current) => current.filter((e) => e.id !== event.id))
    setDeleteTarget(null)
  }

  if (loading) {
    return (
      <div className="overflow-hidden [container-type:inline-size]">
        {[0, 1].map((i) => (
          <div key={i} className={`size-[63cqw] animate-pulse rounded-full bg-secondary ${i % 2 ? 'ml-[53.5cqw] -mt-[10cqw]' : '-ml-[16.5cqw]'}`} />
        ))}
      </div>
    )
  }

  if (events.length === 0) {
    return (
      <p className="px-6 text-[15px] font-light text-muted-foreground">
        {mode === 'private'
          ? 'Anything you hide from Activity is kept here.'
          : isOwn
            ? 'What you cook and the tips you leave show up here.'
            : 'Nothing here yet.'}
      </p>
    )
  }

  // A score without words has nothing to show anymore. On someone else's
  // profile, neither does a plain "Cooked" when they also left a tip on the same dish.
  const tipped = new Set(events.flatMap((event) => (event.type === 'reviewed' && event.comment ? [event.recipeId] : [])))
  const shown = events.filter((event) => {
    if (event.type === 'reviewed') return Boolean(event.comment)
    if (event.type === 'cooked' && !isOwn && !event.cookNote && !event.cookPhotos?.length) return !tipped.has(event.recipeId)
    return true
  })
  const plates = shown.filter((event) => event.type !== 'badge')

  return (
    <div className="overflow-x-clip pb-4 [container-type:inline-size]">
      {error && (
        <p className="px-6 pb-2 text-xs text-destructive">{error}</p>
      )}

      {/* Big plates coming in from the left and the right, with the words beside them. */}
      <ul>
        {shown.map((event) => {
          if (event.type === 'badge') {
            return (
              <li key={event.id} className="relative z-10 px-6 py-8 text-center">
                <p className="font-serif text-xl font-light text-foreground">Earned {event.label}</p>
                <p className={`mt-1 ${FACTS}`}>{formatRelativeTime(event.createdAt)}</p>
              </li>
            )
          }

          const plateIndex = plates.indexOf(event)
          const right = plateIndex % 2 === 1
          const words = event.type === 'reviewed' ? event.comment : event.cookNote
          const photos = event.type === 'cooked' ? (event.cookPhotos ?? []) : []
          const picture = photos[0] ?? event.recipePlate ?? event.recipeImage
          const round = photos.length > 0 || Boolean(event.recipePlate)
          // Long words need the full height, so their neighbors can't tuck in.
          const long = (words?.length ?? 0) > 70 || (plateIndex > 0 && wordsOf(plates[plateIndex - 1]).length > 70)

          return (
            <motion.li
              key={event.id}
              initial={{ opacity: 0, x: right ? 60 : -60 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
              className={`relative flex min-h-[63cqw] items-center gap-[5cqw] ${right ? 'flex-row-reverse' : ''} ${plateIndex > 0 ? (long ? 'mt-6' : '-mt-[9cqw]') : ''}`}
            >
              <button
                type="button"
                onClick={() => onOpenRecipe(event.recipeId)}
                aria-label={`Open ${event.recipeTitle}`}
                className={`relative size-[63cqw] shrink-0 overflow-hidden bg-secondary ${round ? 'rounded-full' : 'rounded-[2.5rem]'} ${right ? '-mr-[16.5cqw]' : '-ml-[16.5cqw]'}`}
              >
                <Image src={picture} alt="" fill className="object-cover" />
              </button>

              <div className={`min-w-0 flex-1 ${right ? 'pl-6' : 'pr-6'}`}>
                {words ? (
                  <p className="font-serif text-xl font-light leading-[1.3] text-foreground text-pretty">“{words}”</p>
                ) : (
                  <p className="font-serif text-xl font-light leading-[1.3] text-foreground">{eventHeadline(event)}</p>
                )}
                <button type="button" onClick={() => onOpenRecipe(event.recipeId)} className={`mt-2 block text-left leading-snug text-balance ${FACTS}`}>
                  {event.recipeTitle}
                  <span className="block">{formatRelativeTime(event.createdAt)}</span>
                </button>
                {photos.length > 1 && (
                  <div className="mt-3 flex gap-1.5">
                    {photos.slice(1, 4).map((photo) => (
                      <span key={photo} className="relative size-10 overflow-hidden rounded-full bg-secondary">
                        <Image src={photo} alt="" fill className="object-cover" />
                      </span>
                    ))}
                  </div>
                )}
                {isOwn && (
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId((current) =>
                          current === event.id ? null : event.id,
                        )
                      }
                      aria-label="Activity options"
                      aria-expanded={openMenuId === event.id}
                      className="-ml-3 flex size-11 items-center justify-center text-muted-foreground"
                    >
                      <MoreHorizontal size={19} strokeWidth={1.5} />
                    </button>

                    {openMenuId === event.id && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setOpenMenuId(null)}
                        />
                        <div className="absolute left-0 top-10 z-50 min-w-44 rounded-3xl border border-border bg-background p-2 shadow-lg">
                          {event.type !== 'badge' && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                setEditTarget(event)
                              }}
                              className="h-11 w-full rounded-2xl px-3 text-left text-sm text-foreground"
                            >
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => (mode === 'private' ? handleUnhide(event) : handleHide(event))}
                            className="h-11 w-full rounded-2xl px-3 text-left text-sm text-foreground"
                          >
                            {mode === 'private' ? 'Unhide' : 'Hide from activity'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null)
                              setDeleteTarget(event)
                            }}
                            className="h-11 w-full rounded-2xl px-3 text-left text-sm text-foreground"
                          >
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </motion.li>
          )
        })}
      </ul>

      {hasMore && (
        <button
          type="button"
          onClick={handleLoadMore}
          disabled={loadingMore}
          className="mx-auto my-3 rounded-full bg-secondary px-4 py-2 text-xs font-medium text-secondary-foreground disabled:opacity-60"
        >
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      )}

      {editTarget?.type === 'cooked' && (
        <MadeItSheet
          open
          onClose={() => setEditTarget(null)}
          recipeId={editTarget.recipeId}
          userId={profileUserId}
          hasMadeItBefore
          onLogged={() => { }}
          editingCook={{
            rowId: editTarget.cookRowId,
            photoUrls: editTarget.cookPhotos,
            note: editTarget.cookNote,
            coOwners: editTarget.coOwners,
          }}
          canManageCoOwner={!editTarget.viewerIsCoOwner}
          onEdited={({ photoUrls, note }) => {
            const target = editTarget
            setEvents((current) =>
              current.map((e) =>
                e.id === target.id && e.type === 'cooked'
                  ? { ...e, cookPhotos: photoUrls, cookNote: note }
                  : e,
              ),
            )
            setEditTarget(null)
          }}
        />
      )}

      {editTarget?.type === 'reviewed' && (
        <BottomSheet
          open
          onClose={() => setEditTarget(null)}
          title="Edit rating"
          minHeightVh={0}
        >
          <RateWithNoteForm
            recipeId={editTarget.recipeId}
            userId={profileUserId}
            existingRating={editTarget.rating}
            existingNote={editTarget.comment}
            onSaved={(rating, note) => {
              const target = editTarget
              setEvents((current) =>
                current.map((e) =>
                  e.id === target.id && e.type === 'reviewed'
                    ? { ...e, rating, comment: note }
                    : e,
                ),
              )
              setEditTarget(null)
            }}
          />
        </BottomSheet>
      )}

      <BottomSheet
        open={deleteTarget != null}
        onClose={() => setDeleteTarget(null)}
        title={
          deleteTarget?.type === 'cooked' && deleteTarget.viewerIsCoOwner
            ? 'Leave this post?'
            : 'Delete this?'
        }
        minHeightVh={0}
      >
        <div className="flex flex-col gap-4 pb-4">
          <p className="text-sm text-muted-foreground">
            {deleteTarget?.type === 'cooked'
              ? deleteTarget.viewerIsCoOwner
                ? "This removes you from this joint cook — the post stays up under everyone else's names, just without yours on it. This can't be undone."
                : "This removes your cook history for this recipe, including any photos and notes — not just this line in the feed. This can't be undone."
              : deleteTarget?.type === 'reviewed'
                ? "This removes your rating and note for this recipe entirely — not just from the feed. This can't be undone."
                : "This removes the badge. This can't be undone."}
          </p>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="flex h-12 w-full items-center justify-center rounded-full bg-black text-sm font-medium text-white disabled:opacity-60"
          >
            {deleting
              ? (deleteTarget?.type === 'cooked' && deleteTarget.viewerIsCoOwner ? 'Leaving…' : 'Deleting…')
              : (deleteTarget?.type === 'cooked' && deleteTarget.viewerIsCoOwner ? 'Leave' : 'Delete')}
          </button>

          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
            className="flex h-12 w-full items-center justify-center rounded-full bg-secondary text-sm font-medium text-secondary-foreground disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </BottomSheet>
    </div>
  )
}
