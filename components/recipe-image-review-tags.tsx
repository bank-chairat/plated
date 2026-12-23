'use client'

import { useEffect, useState } from 'react'
import { ChefHat, Check, Star, MessageCircle } from 'lucide-react'
import BottomSheet from '@/components/bottom-sheet'
import MadeItSheet from '@/components/made-it-sheet'
import { ReviewsList, RatingStars, CommentForm, AuthorNoteForm } from '@/components/recipe-reviews-section'

export type PinnedReview = {
  id: string
  user_id: string
  rating: number | null
  comment: string | null
  reviewerName: string
  reviewerImage: string | null
  position_x: number | null
  position_y: number | null
  created_at: string
}

type Props = {
  recipeId: string
  userId: string
  reviews: PinnedReview[]
  myReview: PinnedReview | null
  /** Displayed inside the bottom sheet, above the comment list — omit if
   * this context doesn't have author-note data available. */
  authorNote?: PinnedReview | null
  /** Whether the current user owns this recipe — enables the author-note
   * write form inside the bottom sheet instead of the comment form. */
  isOwner?: boolean
  /** The logged-in user's own profile photo, shown next to the comment
   * input in the bottom sheet's footer. */
  currentUserImage?: string | null
  /** The logged-in user's own display name, used for the optimistic
   * entry added to the local reviews list right after they post a
   * comment/rating/note — real apps show your actual name in a shared
   * comment list rather than a literal "You" (which reads fine in a
   * notification but not sitting among everyone else's real names), so
   * this needs to be the real thing, not a placeholder. Falls back to
   * 'You' only if the caller genuinely doesn't have it. */
  currentUserName?: string
  /** Which edge of the photo the badge/icons anchor to — 'bottom' avoids
   * the standalone page's top-left "Back" button; 'top' is used in the
   * Discover swipe deck instead, since that context has nothing at the
   * bottom of the photo to collide with. */
  badgeAnchor?: 'top' | 'bottom'
  /** Distance in px from that edge — needs to clear whatever header sits
   * above the photo in that context. */
  badgeOffset?: number
  /** True while the recipe itself is still locked (not saved/unlocked/
   * owned) — rating and commenting need the actual recipe content to be
   * meaningful, so both icons are disabled rather than opening their
   * sheets on a recipe the person can't see yet. */
  locked?: boolean
  /** How many times the viewer has personally logged cooking this
   * recipe — 0 means they haven't yet. Omit the whole "I made this"
   * icon (e.g. for contexts that don't track it) by leaving both this
   * and totalCooks undefined. */
  timesCooked?: number
  /** Total cooks across everyone, shown as a small badge on the icon. */
  totalCooks?: number
}

export default function RecipeImageReviewTags({
  recipeId,
  userId,
  reviews = [],
  myReview,
  authorNote = null,
  isOwner = false,
  currentUserImage = null,
  currentUserName = 'You',
  badgeAnchor = 'bottom',
  badgeOffset = 16,
  locked = false,
  timesCooked: initialTimesCooked,
  totalCooks: initialTotalCooks,
}: Props) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const [madeItSheetOpen, setMadeItSheetOpen] = useState(false)
  const [timesCooked, setTimesCooked] = useState(initialTimesCooked ?? 0)
  const [totalCooks, setTotalCooks] = useState(initialTotalCooks ?? 0)
  const showMadeIt = initialTimesCooked !== undefined || initialTotalCooks !== undefined

  // Local copies of reviews/authorNote, seeded from props but updated
  // directly (not via a refetch) when the person posts a comment,
  // rating, or note themselves — see the onPosted/onSaved comments on
  // recipe-reviews-section.tsx for why this exists: router.refresh()
  // doesn't reach this component's data, which is fetched client-side
  // by the parent, and a full reload of everything (recipe, pantry,
  // unlock status, cook counts...) is a lot of network weight just to
  // show one new line of text. Kept in sync with the props too, so an
  // actual reload elsewhere (e.g. switching recipes) still wins.
  const [localReviews, setLocalReviews] = useState<PinnedReview[]>(reviews)
  const [localAuthorNote, setLocalAuthorNote] = useState<PinnedReview | null>(authorNote)

  useEffect(() => {
    setLocalReviews(reviews)
  }, [reviews])

  useEffect(() => {
    setLocalAuthorNote(authorNote)
  }, [authorNote])

  const comments = localReviews.filter((r) => r.comment != null)
  const rated = localReviews.filter((r) => r.rating != null)
  const averageRating = rated.length > 0 ? rated.reduce((sum, r) => sum + (r.rating ?? 0), 0) / rated.length : null
  const myRating = localReviews.find((r) => r.user_id === userId && r.rating != null) ?? null

  // Shows right away in the average, without waiting for a reload.
  function saveMyRating(rating: number) {
    setLocalReviews((prev) => {
      const mine = prev.findIndex((r) => r.user_id === userId && r.rating != null)
      if (mine !== -1) return prev.map((r, i) => (i === mine ? { ...r, rating } : r))
      return [
        ...prev,
        {
          id: `optimistic-${Date.now()}`,
          user_id: userId,
          rating,
          comment: null,
          reviewerName: currentUserName,
          reviewerImage: currentUserImage,
          position_x: null,
          position_y: null,
          created_at: new Date().toISOString(),
        },
      ]
    })
  }

  const edgeStyle = badgeAnchor === 'top' ? { top: badgeOffset } : { bottom: badgeOffset }

  return (
    <>
      <div
        className="pointer-events-none absolute inset-x-4 z-10 flex min-w-0 items-center justify-between gap-2"
        style={edgeStyle}
      >
        {/* Made-it pill — bottom left. Neutral pill body (variant D from
        the earlier mockup round) with a small colored icon badge doing
        the "something happened" signaling instead of the whole pill
        being solid green — keeps it visually paired with the
        rate/comment capsule on the right rather than looking like an
        unrelated loud alert. Decorative (no tap) while locked, same as
        it's always been; otherwise opens the same MadeItSheet the icon
        used to. Shows even at zero — "be the first" is exactly the
        invitation a brand-new recipe should make, not something to
        hide until someone else has already gone first. */}
        {showMadeIt && (
          locked ? (
            <span
              className={`pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-full $"h-8 max-w-[58%] bg-card/95 pl-1 pr-2.5 shadow-lg backdrop-blur"`}
            >
              <span
                className={`flex size-6 items-center justify-center rounded-full ${timesCooked > 0 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
                  }`}
              >
                {timesCooked > 0 ? <Check size={13} /> : <ChefHat size={13} />}
              </span>
              <span className="whitespace-nowrap text-sm leading-none text-foreground">
                {totalCooks > 0 ? `${totalCooks} made this` : 'Be the first'}
              </span>
            </span>
          ) : (
            <button
              onClick={() => setMadeItSheetOpen(true)}
              aria-label={
                timesCooked > 0
                  ? `Log another cook — you've made this ${timesCooked} time${timesCooked === 1 ? '' : 's'}`
                  : 'I made this'
              }
              className={`pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-full $"h-8 max-w-[58%] bg-card/95 pl-1 pr-2.5 shadow-lg backdrop-blur"`}
            >
              <span
                className={`flex size-6 items-center justify-center rounded-full ${timesCooked > 0 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
                  }`}
              >
                {timesCooked > 0 ? <Check size={13} /> : <ChefHat size={13} />}
              </span>
              <span className="whitespace-nowrap text-sm leading-none text-foreground">
                {totalCooks > 0 ? `${totalCooks} made this` : 'Be the first'}
              </span>
            </button>
          )
        )}

        {/* Stars and comments, together in one button. */}
        {!locked && (
          <div
            className={`pointer-events-auto flex min-w-0 shrink-0 items-center overflow-hidden rounded-full $"h-8 bg-card/95 shadow-lg backdrop-blur"`}
          >
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label="Ratings and comments"
              className="flex h-full items-center gap-3 px-3.5 text-sm leading-none text-foreground"
            >
              <span className="flex items-center gap-1.5">
                <Star size={15} strokeWidth={1.5} fill={myRating ? 'currentColor' : 'none'} />
                {averageRating !== null ? averageRating.toFixed(1) : 'Rate'}
              </span>
              <span className="flex items-center gap-1.5">
                <MessageCircle size={15} strokeWidth={1.5} />
                {comments.length > 0 && comments.length}
              </span>
            </button>
          </div>
        )}
      </div>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={averageRating !== null || comments.length > 0 ? 'What people say' : 'Be the first to say something'}
        zIndexBase={70}
        minHeightVh={0}
        footer={
          isOwner ? (
            <AuthorNoteForm
              recipeId={recipeId}
              userId={userId}
              existing={localAuthorNote}
              currentUserImage={currentUserImage}
              onPosted={(note) => {
                setLocalAuthorNote((prev) => ({
                  id: prev?.id ?? `optimistic-${Date.now()}`,
                  user_id: userId,
                  rating: null,
                  comment: note,
                  reviewerName: currentUserName,
                  reviewerImage: currentUserImage,
                  position_x: null,
                  position_y: null,
                  created_at: prev?.created_at ?? new Date().toISOString(),
                }))
              }}
            />
          ) : (
            <CommentForm
              recipeId={recipeId}
              userId={userId}
              currentUserImage={currentUserImage}
              onPosted={(row) => {
                setLocalReviews((prev) => [
                  ...prev,
                  {
                    id: row.id,
                    user_id: userId,
                    rating: null,
                    comment: row.comment,
                    reviewerName: currentUserName,
                    reviewerImage: currentUserImage,
                    position_x: null,
                    position_y: null,
                    created_at: row.created_at,
                  },
                ])
              }}
            />
          )
        }
      >
        <div className="flex flex-col gap-7 px-2 pb-3 pt-3">
          <div className="flex items-center justify-between gap-4">
            {averageRating !== null && (
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-[2.5rem] font-light leading-none text-foreground">{averageRating.toFixed(1)}</span>
                <span className="text-sm text-muted-foreground">{rated.length} {rated.length === 1 ? 'rating' : 'ratings'}</span>
              </div>
            )}
            {!isOwner && (
              <div className={averageRating === null ? 'mx-auto' : ''}>
                <RatingStars recipeId={recipeId} userId={userId} existing={myRating as never} onSaved={saveMyRating} />
              </div>
            )}
          </div>
          <ReviewsList authorNote={localAuthorNote as never} comments={comments as never} />
        </div>
      </BottomSheet>

      {showMadeIt && (
        <MadeItSheet
          open={madeItSheetOpen}
          onClose={() => setMadeItSheetOpen(false)}
          recipeId={recipeId}
          userId={userId}
          hasMadeItBefore={timesCooked > 0}
          onLogged={(result) => {
            setTimesCooked(result.timesCooked)
            setTotalCooks(result.totalCooks)
          }}
        />
      )}
    </>
  )
}
