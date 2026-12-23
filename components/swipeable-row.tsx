'use client'

import { useEffect, useRef, useState } from 'react'

const SWIPE_TRIGGER_PX = 80
const MAX_DRAG_PX = 112
const DIRECTION_LOCK_PX = 8

// Past the trigger point the drag gains heavy resistance and hard-caps,
// so the card can only travel a little beyond "armed" — it should feel
// like pulling against a spring, not free-sliding across the screen.
function dampen(raw: number) {
  const abs = Math.abs(raw)
  const eased = abs <= SWIPE_TRIGGER_PX ? abs : SWIPE_TRIGGER_PX + (abs - SWIPE_TRIGGER_PX) * 0.25
  return Math.sign(raw) * Math.min(eased, MAX_DRAG_PX)
}

/** Swipe right → onSwipeRight if provided; swipe left → onSwipeLeft if
 * provided. Either side can be omitted — that direction just gives a
 * small elastic tug and never triggers, instead of looking broken.
 * Stamp wording defaults to "Bought"/"Discard" (the grocery-list use
 * case) but is overridable via rightStampLabel/leftStampLabel for other
 * meanings (e.g. "Add to list"). Direction-locks on the first few px of
 * movement so vertical scrolling through the list still works; below
 * the trigger threshold the card springs back. Also renders hidden
 * buttons so the actions remain reachable by keyboard / screen readers.
 *
 * Pass `hint` on exactly one row (typically the first one in a list) to
 * play a brief one-time peek nudge shortly after mount — a lightweight
 * "this row swipes" cue for first-time viewers, well under the trigger
 * threshold so it never fires the action itself. */
export default function SwipeableRow({
  children,
  onSwipeRight,
  onSwipeLeft,
  rightLabel,
  leftLabel,
  rightStampLabel = 'Bought',
  leftStampLabel = 'Discard',
  hint = false,
  hintDelayMs = 600,
  stampClassName = 'border-foreground text-foreground',
  stampSize = 'lg',
  hideStamps = false,
}: {
  children: React.ReactNode
  onSwipeRight?: () => void
  onSwipeLeft?: () => void
  rightLabel?: string
  leftLabel?: string
  rightStampLabel?: string
  leftStampLabel?: string
  hint?: boolean
  /** Delay before this row's peek nudge plays. Stagger this per-row
   * (e.g. 600 + idx * 90) to make a whole list ripple instead of every
   * hinted row nudging in lockstep. */
  hintDelayMs?: number
  /** Border/text color classes for the swipe stamp. Defaults to the
   * standard foreground look, which reads fine against a plain card
   * background — override this for rows with a photo underneath (e.g.
   * white text + a shadow, since flat white/black would only work
   * against half of any given photo). */
  stampClassName?: string
  /** 'lg' (default) matches the original grocery-list/Side-pairing-card
   * scale. 'sm' is for compact rows like Ingredients/Instructions, where
   * the full-size badge reads as oversized relative to a single line of
   * text — same badge, just scaled down rather than forcing the row
   * taller to accommodate the bigger one. */
  stampSize?: 'sm' | 'lg'
  /** Suppresses the EDIT/DISCARD badge entirely while keeping the swipe
   * gesture, drag physics, and triggered action fully working — for rows
   * where the badge just doesn't read well no matter how it's sized. */
  hideStamps?: boolean
}) {
  const stampSizeClasses =
    stampSize === 'sm' ? 'border-2 px-1.5 py-0.5 text-sm' : 'border-[3px] px-2 py-0.5 text-lg'

  const [dx, setDx] = useState(0)
  const [settling, setSettling] = useState(false)
  const [done, setDone] = useState(false)
  const drag = useRef<{ startX: number; startY: number; active: boolean; horizontal: boolean | null }>({
    startX: 0,
    startY: 0,
    active: false,
    horizontal: null,
  })

  function handlePointerDown(e: React.PointerEvent) {
    if (done) return
    drag.current = { startX: e.clientX, startY: e.clientY, active: true, horizontal: null }
    setSettling(false)
  }

  function handlePointerMove(e: React.PointerEvent) {
    const d = drag.current
    if (!d.active || done) return
    const moveX = e.clientX - d.startX
    const moveY = e.clientY - d.startY
    if (d.horizontal === null) {
      if (Math.abs(moveX) < DIRECTION_LOCK_PX && Math.abs(moveY) < DIRECTION_LOCK_PX) return
      d.horizontal = Math.abs(moveX) > Math.abs(moveY)
      if (d.horizontal) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          // pointer may already be gone — nothing to capture
        }
      }
    }
    if (!d.horizontal) return
    // A drag toward a side with no handler gets a small elastic tug,
    // capped well below anything that looks actionable.
    if (moveX > 0 && !onSwipeRight) {
      setDx(Math.min(moveX * 0.15, 16))
      return
    }
    if (moveX < 0 && !onSwipeLeft) {
      setDx(Math.max(moveX * 0.15, -16))
      return
    }
    setDx(dampen(moveX))
  }

  function handlePointerEnd() {
    const d = drag.current
    if (!d.active || done) return
    d.active = false
    if (!d.horizontal) return
    setSettling(true)
    setDx(0)
    if (onSwipeRight && dx >= SWIPE_TRIGGER_PX) {
      setDone(true)
      onSwipeRight()
    } else if (onSwipeLeft && dx <= -SWIPE_TRIGGER_PX) {
      setDone(true)
      onSwipeLeft()
    }
  }

  useEffect(() => {
    if (!hint) return
    const direction = onSwipeRight ? 1 : onSwipeLeft ? -1 : 0
    if (direction === 0) return
    let settleTimer: ReturnType<typeof setTimeout>
    const peekTimer = setTimeout(() => {
      setSettling(true)
      setDx(direction * 22)
      settleTimer = setTimeout(() => setDx(0), 380)
    }, hintDelayMs)
    return () => {
      clearTimeout(peekTimer)
      clearTimeout(settleTimer)
    }
    // Intentionally only runs once on mount — this is a first-look cue,
    // not something that should replay on every re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const progress = Math.min(Math.abs(dx) / SWIPE_TRIGGER_PX, 1)

  return (
    <div className="relative">
      {/* The draggable card — the stamp rides on it, Tinder-style */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        style={{
          transform: `translateX(${dx}px)`,
          transition: settling ? 'transform 200ms ease-out' : 'none',
          touchAction: 'pan-y',
        }}
        className="relative select-none"
      >
        {children}

        {/* Swipe stamps — outlined, tilted, fading in with the drag,
          matching the discover page's NOPE stamp */}
        {!hideStamps && onSwipeRight && (
          <div
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 -rotate-12"
            style={{ opacity: dx > 0 ? progress : 0 }}
          >
            <span className={`rounded-md ${stampSizeClasses} font-extrabold uppercase tracking-widest ${stampClassName}`}>
              {rightStampLabel}
            </span>
          </div>
        )}
        {!hideStamps && onSwipeLeft && (
          <div
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 rotate-12"
            style={{ opacity: dx < 0 ? progress : 0 }}
          >
            <span className={`rounded-md ${stampSizeClasses} font-extrabold uppercase tracking-widest ${stampClassName}`}>
              {leftStampLabel}
            </span>
          </div>
        )}
      </div>

      {/* Keyboard / screen-reader fallback for the swipe actions */}
      <span className="sr-only">
        {onSwipeRight && rightLabel && <button onClick={onSwipeRight}>{rightLabel}</button>}
        {onSwipeLeft && leftLabel && <button onClick={onSwipeLeft}>{leftLabel}</button>}
      </span>
    </div>
  )
}
