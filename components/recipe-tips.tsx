'use client'

import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import MadeItSheet from '@/components/made-it-sheet'
import type { PinnedReview } from '@/components/recipe-image-review-tags'
import { AuthorNoteForm, CommentForm, ReviewsList } from '@/components/recipe-reviews-section'
import { FACTS, SECTION_TITLE } from '@/components/recipe-parts'

const SHOWN_AT_FIRST = 3

type Props = {
  recipeId: string
  userId: string
  reviews: PinnedReview[]
  /** The cook's own note, shown first. */
  authorNote?: PinnedReview | null
  /** The cook writes that note here instead of a tip. */
  isOwner?: boolean
  currentUserImage?: string | null
  currentUserName?: string
  /** Looked up here when the page doesn't already know them. */
  timesCooked?: number
  totalCooks?: number
}

/** The last section of a recipe: short tips, right on the page. No score. */
export default function RecipeTips({
  recipeId,
  userId,
  reviews,
  authorNote = null,
  isOwner = false,
  currentUserImage = null,
  currentUserName = 'You',
  timesCooked,
  totalCooks,
}: Props) {
  // Local copies, so a new tip shows right away without loading the page again.
  const [tips, setTips] = useState(reviews)
  const [note, setNote] = useState(authorNote)
  const [showAll, setShowAll] = useState(false)
  const [cooks, setCooks] = useState({ mine: timesCooked ?? 0, all: totalCooks ?? 0 })
  const [madeItOpen, setMadeItOpen] = useState(false)
  useEffect(() => { setTips(reviews) }, [reviews])
  useEffect(() => { setNote(authorNote) }, [authorNote])

  useEffect(() => {
    if (timesCooked !== undefined || totalCooks !== undefined) return
    let cancelled = false
    const count = () => createClient().from('recipe_cooks').select('id', { count: 'exact', head: true }).eq('recipe_id', recipeId)
    Promise.all([count(), count().eq('user_id', userId)]).then(([all, mine]) => {
      if (!cancelled) setCooks({ all: all.count ?? 0, mine: mine.count ?? 0 })
    })
    return () => { cancelled = true }
  }, [recipeId, userId, timesCooked, totalCooks])

  const written = tips
    .filter((tip) => tip.comment)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
  const shown = showAll ? written : written.slice(0, SHOWN_AT_FIRST)

  const mine = (id: string, comment: string, created_at: string): PinnedReview => ({
    id,
    user_id: userId,
    rating: null,
    comment,
    reviewerName: currentUserName,
    reviewerImage: currentUserImage,
    position_x: null,
    position_y: null,
    created_at,
  })

  return (
    <section>
      <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
        <h2 className={SECTION_TITLE}>Tips</h2>
        {cooks.all > 0 && <span className={FACTS}>{cooks.all} made this</span>}
      </div>

      <ReviewsList authorNote={note as never} comments={shown as never} />
      {written.length === 0 && !note && !isOwner && <p className={FACTS}>No tips yet. Yours can be the first.</p>}

      {written.length > shown.length && (
        <button type="button" onClick={() => setShowAll(true)} className="mt-2 h-11 text-sm text-foreground">
          Show all {written.length}
        </button>
      )}

      <div className="mt-6">
        {isOwner ? (
          <AuthorNoteForm
            recipeId={recipeId}
            userId={userId}
            existing={note as never}
            currentUserImage={currentUserImage}
            onPosted={(text) => setNote(mine(note?.id ?? `new-${Date.now()}`, text, note?.created_at ?? new Date().toISOString()))}
          />
        ) : (
          <CommentForm
            recipeId={recipeId}
            userId={userId}
            currentUserImage={currentUserImage}
            placeholder="Add your own tip"
            onPosted={(row) => setTips((prev) => [...prev, mine(row.id, row.comment, row.created_at)])}
          />
        )}
      </div>

      <>
          <div className="mt-4 flex items-center justify-between gap-4">
            <span className={FACTS}>{cooks.mine > 0 && `You made this ${cooks.mine === 1 ? 'once' : cooks.mine === 2 ? 'twice' : `${cooks.mine} times`}`}</span>
            <button type="button" onClick={() => setMadeItOpen(true)} className="flex h-11 shrink-0 items-center gap-1.5 text-[15px] text-foreground">
              {cooks.mine > 0 ? 'Made it again' : 'I made this'}
              <ArrowRight size={16} strokeWidth={1.5} />
            </button>
          </div>
          <MadeItSheet
            open={madeItOpen}
            onClose={() => setMadeItOpen(false)}
            recipeId={recipeId}
            userId={userId}
            hasMadeItBefore={cooks.mine > 0}
            onLogged={(result) => setCooks({ mine: result.timesCooked, all: result.totalCooks })}
          />
      </>
    </section>
  )
}
