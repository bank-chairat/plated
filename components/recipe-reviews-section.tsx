'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { ArrowUp, Star, UserRound } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export type Review = {
  id: string
  user_id: string
  rating: number | null
  comment: string | null
  is_author_note: boolean
  created_at: string
  reviewerName: string
  reviewerImage: string | null
}

type Props = {
  recipeId: string
  userId: string
  isOwner: boolean
  comments: Review[]
  authorNote: Review | null
  myReview: Review | null
  currentUserImage?: string | null
}

const AVATAR_TINTS = ['bg-primary/15 text-primary', 'bg-accent text-accent-foreground', 'bg-secondary text-secondary-foreground']

function avatarTintFor(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return AVATAR_TINTS[hash % AVATAR_TINTS.length]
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

/** Author's note callout plus the divided list of everyone's comments —
 * the scrollable part of the sheet, no input. Star rows only show on
 * items that actually carry a rating (a comment-only entry has none). */
export function ReviewsList({ authorNote, comments = [] }: { authorNote: Review | null; comments: Review[] }) {
  return (
    <div className="flex flex-col gap-4">
      {authorNote && (
        <div className="rounded-3xl bg-secondary px-4 py-3">
          <p className="mb-1 text-sm text-muted-foreground">Author's note</p>
          <p className="text-sm text-foreground leading-relaxed">{authorNote.comment}</p>
        </div>
      )}

      {comments.length > 0 && (
        <ul className="flex flex-col gap-6">
          {comments.map((review) => (
            <li key={review.id} className="flex gap-3">
              <span className={`relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm ${avatarTintFor(review.reviewerName)}`}>
                {review.reviewerImage ? (
                  <Image src={review.reviewerImage} alt="" fill className="object-cover" />
                ) : (
                  review.reviewerName?.[0]?.toUpperCase() ?? '?'
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm text-foreground">
                  {review.reviewerName}
                  <span className="font-light text-muted-foreground">{formatRelativeTime(review.created_at)}</span>
                </p>
                <p className="mt-1 text-[15px] leading-relaxed text-foreground">{review.comment}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Compact star-only rating control — a user has at most one rating per
 * recipe. Submitting updates that existing rating (found by looking up
 * their prior rating row) rather than inserting a new one each time. */
export function RatingStars({
  recipeId,
  userId,
  existing,
  size = 24,
  onSaved,
  autoSubmit = true,
}: {
  recipeId: string
  userId: string
  existing: Review | null
  size?: number
  /** Called with the value that was just saved, so a parent tracking
   * its own local copy of the reviews list (see RecipeImageReviewTags)
   * can update it immediately instead of waiting on a refetch. */
  onSaved?: (value: number) => void
  /** When false, tapping a star only selects it locally — you submit
   * explicitly via the Submit button that appears instead of it saving
   * on every tap. */
  autoSubmit?: boolean
}) {
  const router = useRouter()
  const [rating, setRating] = useState(existing?.rating ?? 0)
  const [hoverRating, setHoverRating] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(value: number) {
    setSaving(true)
    setError(null)
    const supabase = createClient()

    // Look for the user's existing rating row (a row with a non-null
    // rating, not a comment-only row) and update it in place; otherwise
    // insert a fresh one. This is what actually enforces "one rating per
    // user" now that there's no DB constraint doing it for us.
    const { data: existingRow } = await supabase
      .from('reviews')
      .select('id')
      .eq('recipe_id', recipeId)
      .eq('user_id', userId)
      .eq('is_author_note', false)
      .not('rating', 'is', null)
      .maybeSingle()

    const { error: writeError } = existingRow
      ? await supabase.from('reviews').update({ rating: value }).eq('id', existingRow.id)
      : await supabase.from('reviews').insert({ recipe_id: recipeId, user_id: userId, rating: value, comment: null, is_author_note: false })

    setSaving(false)
    if (writeError) {
      console.error('Failed to submit rating:', writeError)
      setError(writeError.message || 'Could not submit your rating.')
      return
    }
    router.refresh()
    onSaved?.(value)
  }

  function selectStar(value: number) {
    setRating(value)
    if (autoSubmit) submit(value)
  }

  const displayRating = hoverRating || rating

  return (
    <div className="flex flex-col items-end gap-0.5">
      <div className="-mr-1.5 flex items-center">
        {Array.from({ length: 5 }).map((_, i) => {
          const value = i + 1
          return (
            <button
              key={value}
              type="button"
              disabled={saving}
              onClick={() => selectStar(value)}
              onMouseEnter={() => setHoverRating(value)}
              onMouseLeave={() => setHoverRating(0)}
              aria-label={`Rate ${value} star${value === 1 ? '' : 's'}`}
              className="flex h-10 w-9 items-center justify-center"
            >
              <Star size={size} strokeWidth={1.25} className={value <= displayRating ? 'fill-foreground text-foreground' : 'text-foreground/45'} />
            </button>
          )
        })}
      </div>
      {autoSubmit && <p className="text-xs text-muted-foreground">{saving ? 'Saving…' : rating ? 'Your rating' : 'Tap to rate'}</p>}
      {!autoSubmit && (
        <button
          onClick={() => submit(rating)}
          disabled={rating === 0 || saving}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {saving ? 'Submitting...' : 'Submit'}
        </button>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

/** Star rating plus an optional short note, saved together as one
 * write — the bottom-sheet version of RatingStars, for contexts that
 * want "here's my rating and why" in a single step rather than a
 * separate rate action and comment action. Same one-rating-per-user
 * upsert rule as RatingStars, just carrying the note along with it. */
export function RateWithNoteForm({
  recipeId,
  userId,
  existingRating,
  existingNote,
  onSaved,
}: {
  recipeId: string
  userId: string
  existingRating: number | null
  existingNote: string | null
  /** Called with the saved rating and note (note is null if left
   * blank), so a parent tracking its own local reviews list can update
   * it immediately — same reasoning as RatingStars' onSaved. */
  onSaved: (rating: number, note: string | null) => void
}) {
  const [rating, setRating] = useState(existingRating ?? 0)
  const [hoverRating, setHoverRating] = useState(0)
  const [note, setNote] = useState(existingNote ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSave() {
    if (rating === 0 || saving) return
    setSaving(true)
    setError(null)
    const supabase = createClient()
    const trimmedNote = note.trim() || null

    // Same select-then-write pattern as RatingStars — at most one
    // rating per user per recipe, now carrying the note alongside it.
    const { data: existingRow } = await supabase
      .from('reviews')
      .select('id')
      .eq('recipe_id', recipeId)
      .eq('user_id', userId)
      .eq('is_author_note', false)
      .not('rating', 'is', null)
      .maybeSingle()

    const { error: writeError } = existingRow
      ? await supabase.from('reviews').update({ rating, comment: trimmedNote }).eq('id', existingRow.id)
      : await supabase.from('reviews').insert({ recipe_id: recipeId, user_id: userId, rating, comment: trimmedNote, is_author_note: false })

    setSaving(false)
    if (writeError) {
      console.error('Failed to submit rating:', writeError)
      setError(writeError.message || 'Could not submit your rating.')
      return
    }
    onSaved(rating, trimmedNote)
  }

  const displayRating = hoverRating || rating

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="flex justify-center gap-1.5">
        {Array.from({ length: 5 }).map((_, i) => {
          const value = i + 1
          return (
            <button
              key={value}
              type="button"
              disabled={saving}
              onClick={() => setRating(value)}
              onMouseEnter={() => setHoverRating(value)}
              onMouseLeave={() => setHoverRating(0)}
              aria-label={`Rate ${value} star${value === 1 ? '' : 's'}`}
            >
              <Star size={32} className={value <= displayRating ? 'fill-primary text-primary' : 'text-border'} />
            </button>
          )
        })}
      </div>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Add a note (optional)"
        rows={3}
        className="w-full resize-none rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
      />

      {error && <p className="text-xs text-destructive">{error}</p>}

      <button
        type="button"
        onClick={handleSave}
        disabled={rating === 0 || saving}
        className="flex h-12 w-full items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground disabled:opacity-50"
      >
        {saving ? 'Saving…' : 'Save rating'}
      </button>
    </div>
  )
}

/** Comment-only input — always posts a new row (rating: null), so a
 * user can comment as many times as they like. */
export function CommentForm({
  recipeId,
  userId,
  currentUserImage,
  onPosted,
  placeholder = 'Add a comment',
}: {
  placeholder?: string
  recipeId: string
  userId: string
  currentUserImage?: string | null
  /** Called with the newly-inserted row (real id/created_at from the
   * database, via .select().single() on the same insert — no extra
   * round trip) so a parent tracking its own local reviews list (see
   * RecipeImageReviewTags) can append it immediately for an Instagram-
   * style "comment shows up right away" feel, instead of waiting on
   * router.refresh() — which only helps when this form's data
   * ultimately comes from a server component, and is a no-op for
   * parents like recipe-sheet-content.tsx that fetch client-side. */
  onPosted?: (row: { id: string; comment: string; created_at: string }) => void
}) {
  const router = useRouter()
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (!comment.trim()) return
    setSaving(true)
    setError(null)
    const supabase = createClient()
    const trimmed = comment.trim()
    const { data: insertedRow, error: insertError } = await supabase
      .from('reviews')
      .insert({
        recipe_id: recipeId,
        user_id: userId,
        rating: null,
        comment: trimmed,
        is_author_note: false,
      })
      .select('id, comment, created_at')
      .single()
    setSaving(false)
    if (insertError) {
      console.error('Failed to post comment:', insertError)
      setError(insertError.message || 'Could not post your comment.')
      return
    }
    setComment('')
    router.refresh()
    onPosted?.(insertedRow)
  }

  return (
    <TipField
      value={comment}
      onChange={setComment}
      onSave={handleSubmit}
      canSave={Boolean(comment.trim())}
      saving={saving}
      error={error}
      image={currentUserImage}
      placeholder={placeholder}
    />
  )
}

export function AuthorNoteForm({
  recipeId,
  userId,
  existing,
  currentUserImage,
  onPosted,
}: {
  recipeId: string
  userId: string
  existing: Review | null
  currentUserImage?: string | null
  /** Called with the note text that was just saved, so a parent
   * tracking its own local author-note state (see
   * RecipeImageReviewTags) can update it immediately — same reasoning
   * as CommentForm's onPosted; router.refresh() alone doesn't reach
   * parents that fetch their own data client-side. */
  onPosted?: (note: string) => void
}) {
  const router = useRouter()
  const [note, setNote] = useState(existing?.comment ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (!note.trim()) return
    setSaving(true)
    setError(null)
    const supabase = createClient()

    // Same select-then-write pattern as ratings — at most one author
    // note per user per recipe, enforced in code now.
    const { data: existingRow } = await supabase
      .from('reviews')
      .select('id')
      .eq('recipe_id', recipeId)
      .eq('user_id', userId)
      .eq('is_author_note', true)
      .maybeSingle()

    const { error: writeError } = existingRow
      ? await supabase.from('reviews').update({ comment: note.trim() }).eq('id', existingRow.id)
      : await supabase.from('reviews').insert({ recipe_id: recipeId, user_id: userId, rating: null, comment: note.trim(), is_author_note: true })

    setSaving(false)
    if (writeError) {
      console.error('Failed to save author note:', writeError)
      setError(writeError.message || 'Could not save your note.')
      return
    }
    router.refresh()
    onPosted?.(note.trim())
  }

  return (
    <TipField
      value={note}
      onChange={setNote}
      onSave={handleSubmit}
      canSave={Boolean(note.trim()) && note.trim() !== existing?.comment}
      saving={saving}
      error={error}
      image={currentUserImage}
      placeholder="Add your own tip"
    />
  )
}

/** One line to write on, the same everywhere: your picture, the words, and an arrow that turns black once there's something to post. */
function TipField({ value, onChange, onSave, canSave, saving, error, image, placeholder }: {
  value: string
  onChange: (value: string) => void
  onSave: () => void
  canSave: boolean
  saving: boolean
  error: string | null
  image?: string | null
  placeholder: string
}) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
          {image ? <Image src={image} alt="" fill className="object-cover" /> : <UserRound size={16} strokeWidth={1.5} className="text-muted-foreground" />}
        </span>
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter' && canSave && !saving) onSave() }}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-11 min-w-0 flex-1 border-b border-border bg-transparent text-[15px] font-light text-foreground outline-none placeholder:text-muted-foreground focus:border-foreground"
        />
        <button
          type="button"
          onClick={onSave}
          disabled={!canSave || saving}
          aria-label="Post your tip"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-colors disabled:bg-secondary disabled:text-muted-foreground"
        >
          <ArrowUp size={18} strokeWidth={1.5} />
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-light text-destructive">{error}</p>}
    </div>
  )
}

export default function RecipeReviewsSection({
  recipeId,
  userId,
  isOwner,
  comments = [],
  authorNote,
  myReview,
  currentUserImage,
}: Props) {
  return (
    <section className="flex flex-col gap-4">
      <ReviewsList authorNote={authorNote} comments={comments} />

      {isOwner ? (
        <AuthorNoteForm recipeId={recipeId} userId={userId} existing={authorNote} currentUserImage={currentUserImage} />
      ) : (
        <>
          <RatingStars recipeId={recipeId} userId={userId} existing={myReview} />
          <CommentForm recipeId={recipeId} userId={userId} currentUserImage={currentUserImage} />
        </>
      )}
    </section>
  )
}
