'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MoreHorizontal, Send } from 'lucide-react'
import BottomSheet from '@/components/bottom-sheet'
import BobbingDots from '@/components/bobbing-dots'
import { createClient } from '@/lib/supabase/client'
import { useAppToast } from '@/components/app-toast'
import RecipePhotoGallery from '@/components/recipe-photo-gallery'
import RecipeSheetContent from '@/components/recipe-sheet-content'

type Thread = {
  id: string
  title: string
  body: string
  images: string[]
  created_at: string
  recipe: { id: string; title: string; image: string | null; author: { id: string; name: string; image: string | null } } | null
  author: {
    id: string
    name: string
    image: string | null
  }
}

type Comment = {
  id: string
  body: string
  created_at: string
  author: {
    id: string
    name: string
    image: string | null
  }
}

type Props = {
  open: boolean
  thread: Thread | null
  viewerId: string
  canComment: boolean
  onClose: () => void
  onCommentAdded?: () => void
  onCommentDeleted?: () => void
}

function formatRelativeTime(dateString: string) {
  const diffMs = Date.now() - new Date(dateString).getTime()
  const diffMin = Math.floor(diffMs / 60000)

  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m`

  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h`

  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 7) return `${diffDay}d`

  const diffWeek = Math.floor(diffDay / 7)
  if (diffWeek < 5) return `${diffWeek}w`

  return new Date(dateString).toLocaleDateString()
}

export default function ThreadCommentsSheet({
  open,
  thread,
  viewerId,
  canComment,
  onClose,
  onCommentAdded,
  onCommentDeleted,
}: Props) {
  // Only needed for RecipeSheetContent's onChanged below — not for
  // navigating to the recipe anymore (see the earlier switch from
  // router.push to the quick-look sheet).
  const router = useRouter()
  const { showToast } = useAppToast()

  const [comments, setComments] = useState<Comment[]>([])
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [deleteComment, setDeleteComment] =
    useState<Comment | null>(null)

  const [deleting, setDeleting] = useState(false)

  // Attached-recipe quick look — opens as a bottom sheet stacked above
  // this one (zIndexBase 70, matching EditThreadSheet's confirm-delete
  // sheet nested the same way) instead of navigating to the standalone
  // recipe page.
  const [viewRecipeId, setViewRecipeId] = useState<string | null>(null)

  const loadComments = useCallback(async () => {
    if (!thread) return

    setLoading(true)

    const supabase = createClient()

    const { data: rows, error } = await supabase
      .from('thread_comments')
      .select('id, body, created_at, author_id')
      .eq('thread_id', thread.id)
      .order('created_at', {
        ascending: true,
      })

    if (error) {
      console.error('Failed to load comments:', error)
      setLoading(false)
      return
    }

    const authorIds = [
      ...new Set(
        (rows ?? []).map((row) => row.author_id),
      ),
    ]

    const { data: profiles } = authorIds.length
      ? await supabase
        .from('profiles')
        .select('id, name, image')
        .in('id', authorIds)
      : { data: [] }

    const profileMap = Object.fromEntries(
      (profiles ?? []).map((profile) => [
        profile.id,
        profile,
      ]),
    )

    setComments(
      (rows ?? []).map((row) => ({
        id: row.id,
        body: row.body,
        created_at: row.created_at,
        author:
          profileMap[row.author_id] ?? {
            id: row.author_id,
            name: 'Unknown',
            image: null,
          },
      })),
    )

    setLoading(false)
    // Depends on thread?.id (a stable primitive), not the whole
    // `thread` object — the parent re-derives `thread` fresh from its
    // `threads` prop on every render (see club-view.tsx's
    // commentThread), which gets a brand-new object reference every
    // time router.refresh() re-runs, even when the actual data is
    // identical. Depending on the object itself made this effect treat
    // "the same thread, refreshed" as "a different thread," wiping out
    // the comment just appended optimistically in handleSubmit below
    // and immediately re-fetching it from the network — the "forced
    // refresh" flash. thread.id only actually changes when the viewer
    // is genuinely looking at a different thread.
  }, [thread?.id])

  useEffect(() => {
    if (!open || !thread) return

    loadComments()
    // Same reasoning as loadComments' own dependency above — keyed on
    // thread?.id, not `thread` itself.
  }, [open, thread?.id, loadComments])

  useEffect(() => {
    if (open) return

    const timeout = setTimeout(() => {
      setBody('')
      setComments([])
      setLoading(false)
      setDeleteComment(null)
    }, 300)

    return () => clearTimeout(timeout)
  }, [open])

  async function handleSubmit() {
    const trimmed = body.trim()

    if (!thread || !trimmed || submitting) return

    if (!canComment) {
      showToast('Join the club to comment')
      return
    }

    setSubmitting(true)

    const supabase = createClient()

    const { data: newRow, error } = await supabase
      .from('thread_comments')
      .insert({
        thread_id: thread.id,
        author_id: viewerId,
        body: trimmed,
      })
      .select('id, body, created_at, author_id')
      .single()

    if (error || !newRow) {
      setSubmitting(false)

      console.error(
        'Failed to post comment:',
        error,
      )

      showToast('Could not comment — try again.')
      return
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, name, image')
      .eq('id', viewerId)
      .maybeSingle()

    setComments((current) => [
      ...current,
      {
        id: newRow.id,
        body: newRow.body,
        created_at: newRow.created_at,
        author: profile ?? {
          id: viewerId,
          name: 'You',
          image: null,
        },
      },
    ])

    setBody('')
    setSubmitting(false)

    onCommentAdded?.()
  }

  async function handleDeleteComment() {
    if (!deleteComment || deleting) return

    setDeleting(true)

    const supabase = createClient()

    const { error } = await supabase
      .from('thread_comments')
      .delete()
      .eq('id', deleteComment.id)
      .eq('author_id', viewerId)

    setDeleting(false)

    if (error) {
      console.error(
        'Failed to delete comment:',
        error,
      )

      showToast(
        'Could not delete comment — try again.',
      )

      return
    }

    setComments((current) =>
      current.filter(
        (comment) =>
          comment.id !== deleteComment.id,
      ),
    )

    setDeleteComment(null)
    onCommentDeleted?.()
  }

  if (!thread) return null

  return (
    <>
      <BottomSheet
        open={open}
        onClose={onClose}
        fullHeight
        footer={
          <div className="flex items-end gap-2">
            <textarea
              value={body}
              onChange={(e) =>
                setBody(e.target.value)
              }
              disabled={!canComment || submitting}
              rows={1}
              placeholder={
                canComment
                  ? 'Write a comment...'
                  : 'Join the club to comment'
              }
              className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl bg-secondary px-4 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60"
            />

            <button
              type="button"
              onClick={handleSubmit}
              disabled={
                !canComment ||
                !body.trim() ||
                submitting
              }
              aria-label="Send comment"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-30"
            >
              <Send size={18} />
            </button>
          </div>
        }
      >
        {/* Original post */}
        <div className="pb-4">
          <div className="flex items-center gap-2">
            <div className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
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

            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                {thread.author.name}
              </span>

              {' · '}

              {formatRelativeTime(
                thread.created_at,
              )}
            </p>
          </div>

          <h3 className="mt-2 text-sm font-semibold text-foreground">
            {thread.title}
          </h3>

          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {thread.body}
          </p>

          {thread.images.length > 0 && (
            <div className="mt-3 w-2/3">
              <RecipePhotoGallery images={thread.images} title={thread.title} heading="" />
            </div>
          )}

          {thread.recipe && (
            // Exact same card shape as profile-activity-feed.tsx's
            // non-cook-photo recipe card — image on top, avatar + title
            // + author name below. No stopPropagation needed here (no
            // competing click target in this detail view, unlike the
            // feed row).
            <button
              type="button"
              onClick={() => setViewRecipeId(thread.recipe!.id)}
              className="relative mt-3 w-2/3 overflow-hidden rounded-xl border border-border bg-card text-left"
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
                  <p className="truncate text-xs font-medium text-foreground">{thread.recipe.title}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{thread.recipe.author.name}</p>
                </div>
              </div>
            </button>
          )}
        </div>

        {/* Divider between post and comments */}
        <div className="-mx-4 border-t border-border" />

        {/* Comments */}
        <div className="min-h-[50vh] pt-4">
          {loading ? (
            <div className="flex min-h-[50vh] items-center justify-center">
              <BobbingDots />
            </div>
          ) : comments.length === 0 ? (
            <div className="flex min-h-[50vh] items-center justify-center">
              <div className="text-center">
                <p className="text-sm font-semibold text-foreground">
                  No comments yet
                </p>

                <p className="mt-0.5 text-sm text-muted-foreground">
                  Start the conversation.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {comments.map((comment) => {
                const ownComment =
                  comment.author.id === viewerId

                return (
                  <div
                    key={comment.id}
                    className="flex gap-2.5"
                  >
                    <div className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
                      {comment.author.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={comment.author.image}
                          alt=""
                          className="absolute inset-0 size-full object-cover"
                        />
                      ) : (
                        <span className="text-[10px] font-semibold text-muted-foreground">
                          {comment.author.name?.[0]?.toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">
                            {comment.author.name}
                          </span>

                          {' · '}

                          {formatRelativeTime(
                            comment.created_at,
                          )}
                        </p>

                        {ownComment && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteComment(comment)
                            }
                            aria-label="Comment options"
                            className="-mr-1 -mt-1 flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground"
                          >
                            <MoreHorizontal size={17} />
                          </button>
                        )}
                      </div>

                      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                        {comment.body}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Delete comment confirmation */}
      <BottomSheet
        open={deleteComment !== null}
        onClose={() =>
          setDeleteComment(null)
        }
        title="Delete comment?"
        minHeightVh={0}
        zIndexBase={70}
      >
        <div className="text-center">
          <p className="text-sm text-muted-foreground">
            This comment will be permanently removed.
          </p>

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() =>
                setDeleteComment(null)
              }
              disabled={deleting}
              className="flex-1 rounded-xl bg-secondary py-3 text-sm font-semibold text-secondary-foreground"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleDeleteComment}
              disabled={deleting}
              className="flex-1 rounded-xl bg-foreground py-3 text-sm font-semibold text-background disabled:opacity-40"
            >
              {deleting
                ? 'Deleting…'
                : 'Delete'}
            </button>
          </div>
        </div>
      </BottomSheet>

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
            onChanged={() => router.refresh()}
          />
        )}
      </BottomSheet>
    </>
  )
}
