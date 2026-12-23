'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Users,
  CircleArrowRight,
  Pin,
  Plus,
  MessageCircle,
  Heart,
  Pencil,
  MoreHorizontal,

} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAppToast } from '@/components/app-toast'

import NewThreadSheet from '@/components/new-thread-sheet'
import EditThreadSheet from '@/components/edit-thread-sheet'
import type { GalleryPhoto } from '@/components/recipe-form/types'
import ThreadCommentsSheet from '@/components/thread-comments-sheet'

import ClubOptionsSheets from '@/components/club-options-sheets'
import BottomSheet from '@/components/bottom-sheet'
import RecipeSheetContent from '@/components/recipe-sheet-content'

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

const TINTS = [
  {
    bg: 'bg-primary',
    title: 'text-primary-foreground',
    subtitle: 'text-primary-foreground/70',
    icon: 'text-primary-foreground/25',
  },
  {
    bg: 'bg-accent',
    title: 'text-accent-foreground',
    subtitle: 'text-accent-foreground/70',
    icon: 'text-accent-foreground/25',
  },
  {
    bg: 'bg-secondary',
    title: 'text-secondary-foreground',
    subtitle: 'text-secondary-foreground/70',
    icon: 'text-secondary-foreground/25',
  },
]

function tintForTitle(title: string) {
  const sum = [...title].reduce(
    (acc, ch) => acc + ch.charCodeAt(0),
    0,
  )

  return TINTS[sum % TINTS.length]
}

type Thread = {
  id: string
  title: string
  body: string
  image: string | null
  images: string[]
  pinned: boolean
  reply_count: number
  like_count: number
  liked: boolean
  isNewPost: boolean
  created_at: string
  recipe: { id: string; title: string; image: string | null; author: { id: string; name: string; image: string | null } } | null
  author: {
    id: string
    name: string
    image: string | null
  }
}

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
  club: Club
  threads: Thread[]
  viewerId: string
  viewerName: string
  viewerImage: string | null
  isMember: boolean
  isOwner: boolean
}

export default function ClubView({
  club,
  threads,
  viewerId,
  viewerName,
  viewerImage,
  isMember,
  isOwner,
}: Props) {
  const router = useRouter()
  const { showToast } = useAppToast()

  // Optimistic "just posted" threads — shown prepended above the
  // server-provided `threads` prop immediately after posting, since
  // the default order is now hot-score (see club_threads_ranked in the
  // migration) rather than pure recency, which means a real refetch
  // isn't guaranteed to put a brand-new post first (though it usually
  // will, since near-zero age scores very high). This is purely a
  // client-side confirmation layer — once the real threads list
  // actually contains this post's id (after router.refresh()
  // resolves), it's dropped from here rather than shown twice.
  const [optimisticThreads, setOptimisticThreads] = useState<Thread[]>([])
  const visibleOptimisticThreads = optimisticThreads.filter(
    (ot) => !threads.some((t) => t.id === ot.id),
  )

  const [member, setMember] = useState(isMember)
  const [joining, setJoining] = useState(false)

  const [newThreadOpen, setNewThreadOpen] = useState(false)
  const [postingThread, setPostingThread] = useState(false)

  const [editingThread, setEditingThread] =
    useState<Thread | null>(null)

  const [savingThread, setSavingThread] = useState(false)

  const [likeOverrides, setLikeOverrides] = useState<
    Record<string, { liked: boolean; count: number }>
  >({})

  const [bloomThreadId, setBloomThreadId] =
    useState<string | null>(null)

  // Where within the row the tap actually landed — on a long post
  // (lots of body text, an image stack), the icons used to always
  // anchor near the row's top regardless of where you tapped, meaning
  // scrolling down within a long post and tapping near the bottom
  // still put the icons off-screen above. Now they appear centered on
  // the actual tap point instead.
  const [bloomTapY, setBloomTapY] = useState(0)

  // Attached-recipe quick look — opens as a bottom sheet (same pattern
  // as saved-grid.tsx / profile-view.tsx) instead of navigating to the
  // standalone recipe page.
  const [viewRecipeId, setViewRecipeId] = useState<string | null>(null)

  // Which image is "front" of the stack, per thread — only tapping the
  // image itself advances this; tapping anywhere else in the row still
  // triggers the normal bloom toggle above.
  const [frontImageIndex, setFrontImageIndex] = useState<Record<string, number>>({})

  function advanceThreadImage(threadId: string, count: number) {
    setFrontImageIndex((prev) => ({ ...prev, [threadId]: ((prev[threadId] ?? 0) + 1) % count }))
  }

  // Stores just the id, not the Thread object itself — deriving the
  // live thread from `threads` below means an already-open comments
  // sheet automatically picks up changes (like an attached recipe
  // being deleted and router.refresh() pulling fresh data) instead of
  // showing a frozen snapshot from the moment it was opened. Same fix
  // as the earlier `threads: initialThreads` useState bug this file
  // hit for the whole list.
  const [commentThreadId, setCommentThreadId] =
    useState<string | null>(null)
  const commentThread = commentThreadId
    ? threads.find((t) => t.id === commentThreadId) ?? null
    : null

  const [deletingThread, setDeletingThread] = useState(false)

  const [clubOptionsOpen, setClubOptionsOpen] = useState(false)

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('nav-hidden', {
        detail: true,
      }),
    )

    return () =>
      window.dispatchEvent(
        new CustomEvent('nav-hidden', {
          detail: false,
        }),
      )
  }, [])

  useEffect(() => {
    router.prefetch('/explore?view=clubs')
  }, [router])

  const tint = tintForTitle(club.title)

  async function handleJoinClub() {
    if (isOwner || member || joining) return

    setJoining(true)

    const supabase = createClient()

    const { error } = await supabase
      .from('club_members')
      .insert({
        club_id: club.id,
        user_id: viewerId,
        role: 'member',
        status: 'accepted',
      })

    setJoining(false)

    if (error) {
      console.error('Failed to join club:', error)
      showToast('Could not join the club — try again.')
      return
    }

    setMember(true)
    showToast('Joined')
  }

  async function handleCreateThread({
    title,
    body,
    imageFiles,
    recipeId,
  }: {
    title: string
    body: string
    imageFiles: File[]
    recipeId: string | null
  }) {
    if (!isOwner && !member) {
      showToast('Join the club to post')
      return
    }

    setPostingThread(true)

    const supabase = createClient()

    // Reuses the club-images bucket rather than creating a separate
    // one — its RLS policy only cares that the path starts with the
    // uploader's own user id (auth.uid()::text = foldername[1]), so a
    // "thread-" filename prefix under that same folder is enough to
    // keep thread photos distinguishable without needing new storage
    // policies. Uploaded sequentially rather than via Promise.all so a
    // failure partway through stops cleanly instead of leaving some
    // uploads in flight while the error path already fired.
    const imageUrls: string[] = []
    for (const file of imageFiles) {
      const path = `${viewerId}/thread-${Date.now()}-${file.name}`
      const { error: uploadError } = await supabase.storage
        .from('club-images')
        .upload(path, file, { upsert: true, contentType: file.type })

      if (uploadError) {
        console.error('Failed to upload thread image:', uploadError)
        setPostingThread(false)
        showToast('Could not upload a photo — try again.')
        return
      }

      const { data: publicUrlData } = supabase.storage.from('club-images').getPublicUrl(path)
      imageUrls.push(publicUrlData.publicUrl)
    }

    const { data: inserted, error } = await supabase
      .from('club_threads')
      .insert({
        club_id: club.id,
        author_id: viewerId,
        title,
        body,
        images: imageUrls,
        recipe_id: recipeId,
      })
      .select('id, created_at')
      .single()

    setPostingThread(false)

    if (error || !inserted) {
      console.error('Failed to create thread:', error)
      showToast('Could not post — try again.')
      return
    }

    // Prepended to the optimistic layer, not the server `threads` prop
    // directly — see that state's own comment for why (default order
    // is hot-score now, so a plain refetch isn't guaranteed to place
    // this first, and the "just posted" confirmation shouldn't depend
    // on winning that ranking).
    setOptimisticThreads((prev) => [
      {
        id: inserted.id,
        title,
        body,
        image: null,
        images: imageUrls,
        pinned: false,
        reply_count: 0,
        like_count: 0,
        liked: false,
        // A post you just created yourself doesn't need the "New"
        // badge — you obviously already know about it.
        isNewPost: false,
        created_at: inserted.created_at,
        recipe: null,
        author: { id: viewerId, name: viewerName, image: viewerImage },
      },
      ...prev,
    ])

    setNewThreadOpen(false)
    showToast('Posted')
    router.refresh()
  }

  async function handleEditThread({
    title,
    body,
    photos,
    recipeId,
  }: {
    title: string
    body: string
    photos: GalleryPhoto[]
    recipeId: string | null
  }) {
    if (!editingThread) return

    setSavingThread(true)

    const supabase = createClient()

    // Same upload-then-insert shape as handleCreateThread — but here
    // each entry is either an existing photo (file: null, keep its
    // preview URL as-is) or a newly picked/swapped one (has a real
    // File, needs uploading first). Resolved in stack order so the
    // saved `images` array matches what the editor actually shows.
    const resolvedImages: string[] = []
    for (const photo of photos) {
      if (!photo.file) {
        resolvedImages.push(photo.preview)
        continue
      }

      const path = `${viewerId}/thread-${Date.now()}-${photo.file.name}`
      const { error: uploadError } = await supabase.storage
        .from('club-images')
        .upload(path, photo.file, { upsert: true, contentType: photo.file.type })

      if (uploadError) {
        console.error('Failed to upload thread image:', uploadError)
        setSavingThread(false)
        showToast('Could not upload a photo — try again.')
        return
      }

      const { data: publicUrlData } = supabase.storage.from('club-images').getPublicUrl(path)
      resolvedImages.push(publicUrlData.publicUrl)
    }

    const { error } = await supabase
      .from('club_threads')
      .update({
        title,
        body,
        images: resolvedImages,
        recipe_id: recipeId,
      })
      .eq('id', editingThread.id)
      .eq('author_id', viewerId)

    setSavingThread(false)

    if (error) {
      console.error('Failed to edit thread:', error)
      showToast('Could not save changes — try again.')
      return
    }

    setEditingThread(null)
    showToast('Saved')
    router.refresh()
  }

  async function handleDeleteThread() {
    if (!editingThread || deletingThread) return

    setDeletingThread(true)

    const supabase = createClient()

    const { error } = await supabase
      .from('club_threads')
      .delete()
      .eq('id', editingThread.id)
      .eq('author_id', viewerId)

    setDeletingThread(false)

    if (error) {
      console.error('Failed to delete thread:', error)
      showToast('Could not delete post — try again.')
      return
    }

    setEditingThread(null)
    showToast('Post deleted')
    router.refresh()
  }

  async function handleToggleLike(thread: Thread) {
    const current = likeOverrides[thread.id] ?? {
      liked: thread.liked,
      count: thread.like_count,
    }

    const next = {
      liked: !current.liked,
      count:
        current.count +
        (current.liked ? -1 : 1),
    }

    setLikeOverrides((prev) => ({
      ...prev,
      [thread.id]: next,
    }))

    const supabase = createClient()

    const { error } = current.liked
      ? await supabase
        .from('thread_likes')
        .delete()
        .eq('thread_id', thread.id)
        .eq('user_id', viewerId)
      : await supabase
        .from('thread_likes')
        .insert({
          thread_id: thread.id,
          user_id: viewerId,
        })

    if (error) {
      console.error('Failed to toggle like:', error)

      setLikeOverrides((prev) => ({
        ...prev,
        [thread.id]: current,
      }))
    }
  }

  return (
    <div className="min-h-full pb-24">
      <div
        className={`relative mx-4 mt-2 aspect-[3/2] overflow-hidden rounded-[1.75rem] ${club.image ? '' : tint.bg
          }`}
      >
        {club.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={club.image}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Users
              size={96}
              strokeWidth={1.5}
              className={tint.icon}
            />
          </div>

        )}

        {club.image && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
        )}

        <button
          type="button"
          onClick={() =>
            router.push('/explore?view=clubs')
          }
          aria-label="Back"
          className="absolute left-3 top-3 flex size-10 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur"
        >
          <ArrowLeft size={18} />
        </button>

        <button
          type="button"
          onClick={() => setClubOptionsOpen(true)}
          aria-label="Club options"
          className="absolute right-3 top-3 flex size-10 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur"
        >
          <MoreHorizontal size={20} />
        </button>
      </div>

      <div className="px-4 pt-4">
        <h1 className="text-balance text-xl font-bold text-foreground">
          {club.title}
        </h1>

        {club.description && (
          <p className="mt-1 text-sm text-muted-foreground">
            {club.description}
          </p>
        )}

        <div className="mt-2">
          {visibleOptimisticThreads.length === 0 && threads.length === 0 ? (
            <div className="flex flex-col items-center gap-0.5 py-16 text-center">
              <p className="text-base font-semibold text-foreground">
                No posts yet
              </p>

              <p className="text-sm text-muted-foreground">
                Be the first to start the conversation.
              </p>
            </div>
          ) : (
            <ul className="-mx-4 flex flex-col divide-y divide-border">
              {[...visibleOptimisticThreads, ...threads].map((thread) => {
                const likeState =
                  likeOverrides[thread.id] ?? {
                    liked: thread.liked,
                    count: thread.like_count,
                  }

                const bloomed =
                  bloomThreadId === thread.id

                const isAuthor =
                  thread.author.id === viewerId

                return (
                  <li
                    key={thread.id}
                    className="relative"
                  >
                    {bloomed && (
                      <div
                        className="fixed inset-0 z-40 bg-background/25 backdrop-blur-[1px]"
                        onClick={() =>
                          setBloomThreadId(null)
                        }
                      />
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect()
                        setBloomTapY(e.clientY - rect.top)
                        setBloomThreadId((prev) =>
                          prev === thread.id
                            ? null
                            : thread.id,
                        )
                      }}
                      className={`relative block w-full px-4 py-3.5 text-left transition-all duration-200 ${bloomed
                        ? 'z-50 -translate-y-0.5 bg-card ring-y-1 ring-black/5'
                        : ''
                        }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="relative flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
                          {thread.author.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thread.author.image}
                              alt=""
                              className="absolute inset-0 size-full object-cover"
                            />
                          ) : (
                            <span className="text-[10px] font-semibold text-muted-foreground">
                              {thread.author.name?.[0]?.toUpperCase()}
                            </span>
                          )}
                        </div>

                        <p className="truncate text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">
                            {thread.author.name}
                          </span>

                          {' · '}

                          {formatRelativeTime(
                            thread.created_at,
                          )}
                        </p>
                      </div>

                      <div className="mt-1.5 flex items-start gap-1.5">
                        {thread.pinned && (
                          <Pin
                            size={13}
                            className="mt-0.5 shrink-0 text-primary"
                          />
                        )}

                        <p className="line-clamp-1 text-sm font-semibold text-foreground">
                          {thread.title}
                        </p>

                        {thread.isNewPost && (
                          // Just compares this post's own created_at
                          // against your last club visit (see
                          // page.tsx) — comments no longer factor in
                          // at all, those are handled by real
                          // notifications instead (see
                          // notify_thread_comment_participants).
                          <span
                            aria-label="New post"
                            className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-foreground"
                          >
                            New
                          </span>
                        )}
                      </div>

                      <p className="mt-0.5 whitespace-pre-line text-sm text-muted-foreground">
                        {thread.body}
                      </p>

                      {thread.images.length > 0 && (() => {
                        const frontIdx = frontImageIndex[thread.id] ?? 0
                        const n = thread.images.length
                        const ordered = Array.from({ length: n }, (_, k) => (frontIdx + k) % n)
                        const frontImage = thread.images[ordered[0]]
                        const backIndices = ordered.slice(1, 3)

                        return (
                          // Tilted stack — tapping the image itself
                          // advances which photo is front (stopPropagation
                          // keeps that from also toggling the row's
                          // bloom menu); tapping anywhere else in the row
                          // still triggers the normal bloom effect. A
                          // <div> here (not a <button>) is what makes
                          // this valid nested inside the row's own
                          // <button> above — divs aren't restricted from
                          // living inside buttons the way nested buttons
                          // would be.
                          <div
                            role={n > 1 ? 'button' : undefined}
                            tabIndex={n > 1 ? 0 : undefined}
                            aria-label={n > 1 ? 'Show next photo' : undefined}
                            onClick={(e) => {
                              if (n <= 1) return
                              e.stopPropagation()
                              advanceThreadImage(thread.id, n)
                            }}
                            onKeyDown={(e) => {
                              if (n <= 1) return
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                e.stopPropagation()
                                advanceThreadImage(thread.id, n)
                              }
                            }}
                            className={`relative w-2/3 ${n > 1 ? 'mb-4 mt-8' : 'mt-2'}`}
                          >
                            {backIndices.map((idx, level) => {
                              const style = [
                                { rotate: 6, x: 10, y: -10, scale: 0.96 },
                                { rotate: -8, x: -10, y: -18, scale: 0.92 },
                              ][level]
                              return (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  key={idx}
                                  src={thread.images[idx]}
                                  alt=""
                                  style={{
                                    zIndex: 10 - level,
                                    transform: `translate(${style.x}px, ${style.y}px) rotate(${style.rotate}deg) scale(${style.scale})`,
                                  }}
                                  className="absolute inset-0 aspect-[4/3] w-full rounded-xl bg-secondary object-cover shadow-md"
                                />
                              )
                            })}

                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={frontImage}
                              alt=""
                              className={`relative z-20 aspect-[4/3] w-full rounded-xl bg-secondary object-cover shadow-md ${n > 1 ? '-rotate-2' : ''
                                }`}
                            />
                          </div>
                        )
                      })()}

                      {thread.recipe && (
                        // Exact same card shape as
                        // profile-activity-feed.tsx's non-cook-photo
                        // recipe card — full-width image on top, small
                        // avatar + title + author name below, crediting
                        // the recipe's actual author (not necessarily
                        // the poster, since an attached recipe can be
                        // one you saved from someone else). Its own
                        // onClick needs stopPropagation same as the
                        // image stack above, since this still lives
                        // inside the row's own button.
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation()
                            setViewRecipeId(thread.recipe!.id)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              e.stopPropagation()
                              setViewRecipeId(thread.recipe!.id)
                            }
                          }}
                          className="relative mt-3 w-2/3 overflow-hidden rounded-xl border border-border bg-card"
                        >
                          {thread.recipe.image && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={thread.recipe.image} alt={thread.recipe.title} className="h-auto w-full" />
                          )}

                          <div className="flex items-center gap-1.5 px-2.5 py-2">
                            <div className="relative size-5 shrink-0 overflow-hidden rounded-full bg-secondary">
                              {thread.recipe.author.image && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={thread.recipe.author.image}
                                  alt=""
                                  className="absolute inset-0 size-full object-cover"
                                />
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-foreground">
                                {thread.recipe.title}
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {thread.recipe.author.name}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </button>

                    {bloomed && (
                      <>
                        {/* Comment */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setBloomThreadId(null)
                            setCommentThreadId(thread.id)
                          }}
                          aria-label="View comments"
                          style={{
                            right: isAuthor
                              ? '8.75rem'
                              : '5rem',
                            top: `${bloomTapY + (isAuthor ? 0 : -4)}px`,
                            transform: isAuthor
                              ? 'translateY(-50%) rotate(-7deg)'
                              : 'translateY(-50%) rotate(-8deg)',
                          }}
                          className="absolute z-50 flex size-12 items-center justify-center rounded-full bg-card text-foreground shadow-md ring-1 ring-black/5 animate-in fade-in zoom-in-50 duration-200"
                        >
                          <MessageCircle size={20} />

                          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-[9px] font-semibold leading-none text-background">
                            {thread.reply_count}
                          </span>
                        </button>

                        {/* Like */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleToggleLike(thread)
                            setBloomThreadId(null)
                          }}
                          aria-label={
                            likeState.liked
                              ? 'Unlike'
                              : 'Like'
                          }
                          style={{
                            right: isAuthor
                              ? '5rem'
                              : '1.5rem',
                            top: `${bloomTapY + (isAuthor ? -10 : -4)}px`,
                            animationDelay:
                              '60ms',
                            transform: isAuthor
                              ? 'translateY(-50%) rotate(6deg)'
                              : 'translateY(-50%) rotate(8deg)',
                          }}
                          className="absolute z-50 flex size-12 items-center justify-center rounded-full bg-card shadow-md ring-1 ring-black/5 animate-in fade-in zoom-in-50 duration-200 fill-mode-backwards"
                        >
                          <Heart
                            size={20}
                            className={
                              likeState.liked
                                ? 'fill-destructive text-destructive'
                                : 'text-foreground'
                            }
                          />

                          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-[9px] font-semibold leading-none text-background">
                            {likeState.count}
                          </span>
                        </button>

                        {/* Edit */}
                        {isAuthor && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setBloomThreadId(null)
                              setEditingThread(thread)
                            }}
                            aria-label="Edit post"
                            style={{
                              right: '1.25rem',
                              top: `${bloomTapY + 4}px`,
                              animationDelay:
                                '120ms',
                              transform:
                                'translateY(-50%) rotate(-5deg)',
                            }}
                            className="absolute z-50 flex size-12 items-center justify-center rounded-full bg-card text-foreground shadow-md ring-1 ring-black/5 animate-in fade-in zoom-in-50 duration-200 fill-mode-backwards"
                          >
                            <Pencil size={20} />
                          </button>
                        )}
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Join / create post FAB */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-50 flex justify-center">
        <div className="flex w-full max-w-lg justify-end px-4">
          <button
            type="button"
            disabled={joining}
            onClick={() => {
              if (!isOwner && !member) {
                handleJoinClub()
                return
              }

              setNewThreadOpen(true)
            }}
            aria-label={
              !isOwner && !member
                ? 'Join club'
                : 'New post'
            }
            className="pointer-events-auto flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl transition-transform duration-300 ease-out active:scale-95 disabled:opacity-50"
          >
            {!isOwner && !member ? (
              <CircleArrowRight size={24} />
            ) : (
              <Plus size={24} />
            )}
          </button>
        </div>
      </div>

      <NewThreadSheet
        open={newThreadOpen}
        userId={viewerId}
        onClose={() =>
          setNewThreadOpen(false)
        }
        onCreate={handleCreateThread}
        submitting={postingThread}
      />

      <EditThreadSheet
        open={editingThread !== null}
        userId={viewerId}
        title={editingThread?.title ?? ''}
        body={editingThread?.body ?? ''}
        images={editingThread?.images ?? []}
        recipe={editingThread?.recipe ?? null}
        saving={savingThread}
        deleting={deletingThread}
        onClose={() => setEditingThread(null)}
        onSave={handleEditThread}
        onDelete={handleDeleteThread}
      />

      <ThreadCommentsSheet
        open={commentThread !== null}
        thread={commentThread}
        viewerId={viewerId}
        canComment={isOwner || member}
        onClose={() => setCommentThreadId(null)}
        onCommentAdded={() => router.refresh()}
        onCommentDeleted={() => router.refresh()}
      />

      <ClubOptionsSheets
        open={clubOptionsOpen}
        club={club}
        viewerId={viewerId}
        isOwner={isOwner}
        isMember={member}
        onClose={() => setClubOptionsOpen(false)}
        onLeftClub={() => {
          setMember(false)
          router.refresh()
        }}
        onClubUpdated={() => {
          router.refresh()
        }}
        onClubDeleted={() => {
          router.push('/explore?view=clubs')
        }}
      />

      <BottomSheet
        open={Boolean(viewRecipeId)}
        onClose={() => setViewRecipeId(null)}
        page
        zIndexBase={70}
      >
        {viewRecipeId && (
          <RecipeSheetContent
            recipeId={viewRecipeId}
            viewerId={viewerId}
            onBack={() => setViewRecipeId(null)}
            // Fires when the recipe is edited or deleted from inside
            // this quick-look sheet — refetches the club page so a
            // deleted recipe's card actually disappears from the post
            // instead of showing stale data until the next unrelated
            // navigation. The DB-side removal (recipe_id set null via
            // the FK) already happened the instant it was deleted; this
            // just catches this page's own client-side props up to it.
            onChanged={() => router.refresh()}
          />
        )}
      </BottomSheet>
    </div>
  )
}
