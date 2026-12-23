'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useDragControls,
  animate,
  type PanInfo,
} from 'framer-motion'

type Props = {
  open: boolean
  onClose: () => void
  title?: string
  /** Rendered absolutely over the left edge of the title row — e.g. a
   * back chevron for a multi-step sheet. Title stays centered regardless. */
  headerLeft?: React.ReactNode
  /** Same idea as headerLeft, mirrored on the right edge — e.g. a
   * Clear/Apply action pair alongside the title. */
  headerRight?: React.ReactNode
  children: React.ReactNode
  /** Pinned below the scrollable content, above the safe area — for a
   * persistent input bar, Instagram-comments style, instead of something
   * you have to scroll down to find. */
  footer?: React.ReactNode
  /** Minimum height as a vh percentage — defaults to a short sheet;
   * pass a bigger number (e.g. 85) for a sheet that should open close
   * to the top of the screen instead of just covering the lower portion.
   * Ignored when fullHeight is true. */
  minHeightVh?: number
  /** Covers the available viewport while keeping the sheet's top edge
   * below the iOS safe area / Dynamic Island. */
  fullHeight?: boolean
  /** Override the content wrapper's className — pass '' for edge-to-edge
   * media instead of the default 'px-4 pt-0'. When provided, the default
   * bottom-padding/safe-area inline style is skipped too, so pass your
   * own padding if you need it. */
  contentClassName?: string
  /** A real page instead of a pull-up panel: covers the screen, slides in
   * from the side, nothing to drag. The content brings its own back button. */
  page?: boolean
  /** Disables swipe-to-dismiss entirely. */
  dragDisabled?: boolean
  /** Base z-index for this sheet's backdrop (content sits one above it). */
  zIndexBase?: number
}

const DISMISS_THRESHOLD = 100

export default function BottomSheet({
  open,
  onClose,
  title,
  headerLeft,
  headerRight,
  children,
  footer,
  minHeightVh = 40,
  fullHeight = false,
  contentClassName,
  page = false,
  dragDisabled = false,
  zIndexBase = 60,
}: Props) {
  const y = useMotionValue(0)
  const dragControls = useDragControls()
  const [mounted, setMounted] = useState(false)
  const [keyboardOffset, setKeyboardOffset] = useState(0)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) {
      setKeyboardOffset(0)
      return
    }

    y.set(0)

    // Freeze the page behind the sheet. iOS otherwise likes to scroll the
    // whole document when an input inside a modal receives focus.
    const scrollY = window.scrollY
    const body = document.body
    const previous = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    }

    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'
    body.style.overflow = 'hidden'

    const viewport = window.visualViewport

    function syncKeyboardOffset() {
      if (!viewport) {
        setKeyboardOffset(0)
        return
      }

      const active = document.activeElement
      const isTextInput =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement ||
        (active instanceof HTMLElement && active.isContentEditable)

      if (!isTextInput) {
        setKeyboardOffset(0)
        return
      }

      // visualViewport shrinks when the iOS keyboard opens. Move ONLY the
      // sheet upward by that covered amount; the page behind it stays frozen.
      const layoutHeight = Math.max(
        document.documentElement.clientHeight,
        window.innerHeight,
      )
      const covered =
        layoutHeight - viewport.height - viewport.offsetTop

      setKeyboardOffset(covered > 80 ? Math.max(0, covered) : 0)
    }

    syncKeyboardOffset()
    viewport?.addEventListener('resize', syncKeyboardOffset)
    viewport?.addEventListener('scroll', syncKeyboardOffset)
    document.addEventListener('focusin', syncKeyboardOffset)
    document.addEventListener('focusout', syncKeyboardOffset)

    return () => {
      viewport?.removeEventListener('resize', syncKeyboardOffset)
      viewport?.removeEventListener('scroll', syncKeyboardOffset)
      document.removeEventListener('focusin', syncKeyboardOffset)
      document.removeEventListener('focusout', syncKeyboardOffset)

      body.style.position = previous.position
      body.style.top = previous.top
      body.style.left = previous.left
      body.style.right = previous.right
      body.style.width = previous.width
      body.style.overflow = previous.overflow

      setKeyboardOffset(0)
      window.scrollTo(0, scrollY)
    }
  }, [open, y])

  function handleDragEnd(
    _e: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) {
    if (info.offset.y > DISMISS_THRESHOLD || info.velocity.y > 500) {
      onClose()
    } else {
      animate(y, 0, {
        type: 'spring',
        stiffness: 400,
        damping: 40,
      })
    }
  }

  function startSheetDrag(e: React.PointerEvent) {
    if (dragDisabled) return
    dragControls.start(e)
  }

  if (!mounted) return null

  if (page) {
    return createPortal(
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.32, ease: [0.3, 0, 0.1, 1] }}
            className="fixed inset-0 select-none overflow-y-auto overflow-x-hidden overscroll-contain bg-background [container-type:inline-size] [scrollbar-width:none]"
            style={{ zIndex: zIndexBase + 1 }}
          >
            <div className={`relative mx-auto min-h-full w-full max-w-lg ${contentClassName ?? 'px-6'}`}>
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body,
    )
  }

  const defaultContentPadding = footer
    ? '0.75rem'
    : 'max(1.25rem, env(safe-area-inset-bottom))'

  /*
   * IMPORTANT:
   * Protect tall sheets from the Dynamic Island by limiting ONLY the
   * sheet's outer height. Do NOT also add safe-area padding inside the
   * header — doing both creates the huge empty area at the top.
   */
  const safeTopMaxHeight =
    'calc(100dvh - max(0.75rem, env(safe-area-inset-top)))'

  const isTallSheet = fullHeight || minHeightVh >= 80

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50"
            style={{ zIndex: zIndexBase }}
          />

          <div
            className="fixed inset-x-0 flex justify-center pointer-events-none"
            style={{
              zIndex: zIndexBase + 1,
              bottom: keyboardOffset,
            }}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{
                type: 'spring',
                stiffness: 380,
                damping: 38,
              }}
              drag="y"
              dragListener={false}
              dragControls={dragControls}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={handleDragEnd}
              style={{
                y,
                minHeight: isTallSheet ? safeTopMaxHeight : `${minHeightVh}vh`,
                height: fullHeight ? safeTopMaxHeight : undefined,
                maxHeight: isTallSheet ? safeTopMaxHeight : '85vh',
              }}
              className="w-full max-w-lg rounded-t-2xl bg-background shadow-lg flex flex-col pointer-events-auto overflow-hidden"
            >
              {/*
                The whole header is draggable so the user does not have to
                hit the tiny visible handle exactly. The visible spacing
                stays compact; there is NO extra Dynamic Island padding here.
              */}
              <div
                onPointerDown={startSheetDrag}
                className={`shrink-0 touch-none select-none ${dragDisabled ? '' : 'cursor-grab active:cursor-grabbing'
                  }`}
              >
                <div className="flex min-h-11 items-center justify-center">
                  <div className="h-1.5 w-10 rounded-full bg-border" />
                </div>

                {title && (
                  <div className="relative px-4 pb-2">
                    <h2 className="text-center font-serif text-xl font-light text-foreground">
                      {title}
                    </h2>

                    {headerLeft && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute left-4 top-1/2 -translate-y-1/2"
                      >
                        {headerLeft}
                      </div>
                    )}

                    {headerRight && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute right-4 top-1/2 -translate-y-1/2"
                      >
                        {headerRight}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div
                className={`flex-1 min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain ${contentClassName ?? 'px-4 pt-0'
                  }`}
                style={
                  contentClassName !== undefined
                    ? undefined
                    : { paddingBottom: defaultContentPadding }
                }
              >
                {children}
              </div>

              {footer && (
                <div className="shrink-0 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  {footer}
                </div>
              )}
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}
