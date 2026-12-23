'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
  useDragControls,
  animate,
  type PanInfo,
} from 'framer-motion'

type Props = {
  open: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  footer?: React.ReactNode
  /** Resting rotation in degrees while the card is idle (not being
   * dragged) — e.g. -3 tilts it slightly counter-clockwise, like a card
   * dropped on a table. Dragging temporarily overrides this. */
  tilt?: number
  /** Override the content wrapper's className. */
  contentClassName?: string
  /** Override the card surface's background (and any other surface
   * classes) — defaults to bg-background. */
  surfaceClassName?: string
  /** Max width of the card, as a Tailwind max-w-* class. */
  maxWidthClassName?: string
  /** Decorative content (e.g. scattered sticker illustrations) rendered
   * behind the card, inside the same draggable wrapper so it moves and
   * tilts along with the card instead of staying pinned to the backdrop. */
  decorations?: React.ReactNode
  /** Same idea as `decorations`, but layered on top of the card surface
   * instead of behind it — for stickers that should read as sitting on
   * top of the card rather than tucked underneath it. */
  decorationsFront?: React.ReactNode
  /** Base z-index for the backdrop (card sits one above it). */
  zIndexBase?: number
}

// How far (px) the card has to be dragged, or how fast it has to be
// flicked, before release counts as "throw it away" instead of "snap
// back to resting position" — same idea as the swipe deck's own
// dismiss threshold.
const DISMISS_DISTANCE = 140
const DISMISS_VELOCITY = 500

type CardProps = {
  title?: string
  children: React.ReactNode
  footer?: React.ReactNode
  tilt: number
  contentClassName?: string
  surfaceClassName?: string
  maxWidthClassName: string
  decorations?: React.ReactNode
  decorationsFront?: React.ReactNode
  /** Bumped (to a new object identity) whenever the backdrop is tapped —
   * triggers the same throw-away animation as a real drag-dismiss, just
   * aimed left or right instead of following a drag gesture. Null means
   * "no external dismiss requested," so this never fires on mount. */
  externalDismiss: { direction: 'left' | 'right' } | null
  onDismiss: () => void
}

// Split out so it can be given a fresh `key` by the parent every time the
// modal opens. x/y/flungOut all live here, scoped to this one mount — so
// there's no stale "thrown across the screen" position left over to reset
// from a previous open. Letting React's own mount/unmount cycle be the
// source of truth is more robust than trying to imperatively reset motion
// values, which depends on effect timing and can be skipped entirely if
// the parent's `open` prop doesn't actually change value between closes
// (e.g. re-hitting the same limit sets the same state, so React bails out
// of the update and `open` never flips false→true for us to react to).
function DraggableCard({
  title,
  children,
  footer,
  tilt,
  contentClassName,
  surfaceClassName,
  maxWidthClassName,
  decorations,
  decorationsFront,
  externalDismiss,
  onDismiss,
}: CardProps) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const [flungOut, setFlungOut] = useState(false)
  // dragListener is turned off below, so the gesture only ever starts
  // from this component's own onPointerDown (a normal React handler) —
  // not from framer's default native pointerdown listener, which
  // (per bottom-sheet.tsx) fires during real DOM bubbling before React
  // ever gets a chance to run a handler that could stop it. With the
  // gesture gated behind our own onPointerDown, a descendant like the
  // "See Premium plans" button can reliably stop it via an ordinary
  // e.stopPropagation() in its own onPointerDown, since both handlers
  // now live in React's synthetic event system and follow normal
  // bubble order relative to each other.
  const dragControls = useDragControls()

  function startDrag(e: React.PointerEvent) {
    dragControls.start(e)
  }

  // Rotation follows horizontal drag, same as the recipe swipe deck's
  // cards, just centered on the resting `tilt` instead of 0 — so
  // dragging right straightens it out, dragging left exaggerates the
  // tilt, and it always eases back to the resting angle on release.
  const dragRotate = useTransform(x, [-300, 300], [tilt - 20, tilt + 20])

  // Shared by both a real drag-dismiss and an externally-triggered one
  // (backdrop tap) — throws the card off in the given direction, then
  // closes once it's off-screen, mirroring the swipe deck's own
  // pass/like exit.
  function flingAway(angle: number) {
    const throwDistance = 900
    setFlungOut(true)
    animate(x, x.get() + Math.cos(angle) * throwDistance, {
      type: 'spring',
      stiffness: 90,
      damping: 26,
    })
    animate(y, y.get() + Math.sin(angle) * throwDistance, {
      type: 'spring',
      stiffness: 90,
      damping: 26,
      onComplete: onDismiss,
    })
  }

  function handleDragEnd(_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    const distance = Math.hypot(info.offset.x, info.offset.y)
    const speed = Math.hypot(info.velocity.x, info.velocity.y)

    if (distance > DISMISS_DISTANCE || speed > DISMISS_VELOCITY) {
      flingAway(Math.atan2(info.velocity.y, info.velocity.x))
    } else {
      animate(x, 0, { type: 'spring', stiffness: 450, damping: 35 })
      animate(y, 0, { type: 'spring', stiffness: 450, damping: 35 })
    }
  }

  // Tapping the backdrop asks for a dismiss from outside — rather than
  // just snapping the card away, send it flying left or right (chosen
  // once per request, not re-rolled on every render) the same way a
  // real swipe-dismiss would.
  useEffect(() => {
    if (!externalDismiss) return
    flingAway(externalDismiss.direction === 'left' ? Math.PI : 0)
    // flingAway closes over the latest x/y/onDismiss already; re-running
    // this effect only cares about externalDismiss changing identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalDismiss])

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, rotate: tilt }}
      animate={{ opacity: 1, scale: 1 }}
      exit={flungOut ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      drag
      dragListener={false}
      dragControls={dragControls}
      onPointerDown={startDrag}
      dragElastic={0.6}
      dragConstraints={{ top: 0, bottom: 0, left: 0, right: 0 }}
      onDragEnd={handleDragEnd}
      style={{ x, y, rotate: dragRotate }}
      className={`relative w-full ${maxWidthClassName} pointer-events-auto cursor-grab active:cursor-grabbing`}
    >
      {decorations}
      <div
        className={`relative z-10 rounded-2xl ${surfaceClassName ?? 'bg-background'} shadow-xl flex flex-col`}
      >
        {title && (
          <div className="px-5 pt-5 pb-1">
            <h2 className="text-base font-semibold text-foreground text-center">{title}</h2>
          </div>
        )}
        <div className={contentClassName ?? 'px-5 pt-2 pb-5'}>{children}</div>
        {footer && <div className="shrink-0 px-5 pb-5 pt-1">{footer}</div>}
      </div>
      {/* pointer-events-none here is load-bearing: this wrapper covers the
        entire card above the surface (z-20 > z-10), so without it, every
        press on the card's content — including buttons — lands on this
        invisible overlay instead, bubbles up to onPointerDown={startDrag},
        and starts a drag while the intended target never sees the event. */}
      {decorationsFront && (
        <div className="absolute inset-0 z-20 pointer-events-none">{decorationsFront}</div>
      )}
    </motion.div>
  )
}

export default function TiltModal({
  open,
  onClose,
  title,
  children,
  footer,
  tilt = -3,
  contentClassName,
  surfaceClassName,
  maxWidthClassName = 'max-w-sm',
  decorations,
  decorationsFront,
  zIndexBase = 60,
}: Props) {
  const [mounted, setMounted] = useState(false)
  // Bumped every time `open` transitions to true, and used as the
  // DraggableCard's key — forcing a brand new instance (and therefore
  // fresh x/y motion values starting at 0) on every single open, instead
  // of reusing one that might still be mid-throw from last time.
  const [instanceKey, setInstanceKey] = useState(0)
  // A new object each time the backdrop is tapped, so DraggableCard's
  // effect (which keys off identity, not value) fires even if the same
  // direction gets rolled twice in a row.
  const [externalDismiss, setExternalDismiss] = useState<{ direction: 'left' | 'right' } | null>(
    null,
  )

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (open) {
      setInstanceKey((k) => k + 1)
      setExternalDismiss(null)
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  function handleBackdropTap() {
    setExternalDismiss({ direction: Math.random() < 0.5 ? 'left' : 'right' })
  }

  if (!mounted) return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleBackdropTap}
            className="fixed inset-0 bg-black/50"
            style={{ zIndex: zIndexBase }}
          />
          <div
            className="fixed inset-0 flex items-center justify-center px-6 pointer-events-none"
            style={{ zIndex: zIndexBase + 1 }}
          >
            <DraggableCard
              key={instanceKey}
              title={title}
              footer={footer}
              tilt={tilt}
              contentClassName={contentClassName}
              surfaceClassName={surfaceClassName}
              maxWidthClassName={maxWidthClassName}
              decorations={decorations}
              decorationsFront={decorationsFront}
              externalDismiss={externalDismiss}
              onDismiss={onClose}
            >
              {children}
            </DraggableCard>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}
