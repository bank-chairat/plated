'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Bookmark } from 'lucide-react'
import BobbingDots from '@/components/bobbing-dots'

/** Title of a section inside a recipe. */
export const SECTION_TITLE = 'font-serif text-2xl font-light tracking-tight text-foreground'

/** Small facts about a dish: "20 min, easy", "4 of 6 at home", "per serving". */
export const FACTS = 'font-facts text-[15px] font-light text-muted-foreground'

/** Bare icon at the top of a page: back, close, save, filters. Still a full thumb-sized target. */
export const ICON_BUTTON = 'pointer-events-auto flex size-11 items-center justify-center text-foreground transition-colors duration-200'

/** Whether the part of a plate behind the clock and icons is bright, like a white plate. Read from the photo itself. */
export function usePlateIsLight(plateRef: React.RefObject<HTMLElement | null>, recipeId?: string) {
  const [light, setLight] = useState(false)
  useEffect(() => {
    const photo = plateRef.current?.querySelector('img')
    if (!photo) return
    const read = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 20
        canvas.height = 5
        const context = canvas.getContext('2d')
        const { naturalWidth: w, naturalHeight: h } = photo
        if (!context || !w) return
        context.drawImage(photo, 0, h * 0.4, w, h * 0.2, 0, 0, 20, 5)
        const { data } = context.getImageData(0, 0, 20, 5)
        // Only the two sides, where the clock and the icons are.
        let sum = 0
        let count = 0
        for (let i = 0; i < data.length; i += 4) {
          const x = (i / 4) % 20
          if (x > 4 && x < 15) continue
          sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11
          count++
        }
        setLight(sum / count > 165)
      } catch {
        setLight(false) // a photo from another site can't be read; white icons on the shade still work
      }
    }
    if (photo.complete) read()
    photo.addEventListener('load', read)
    return () => photo.removeEventListener('load', read)
  }, [plateRef, recipeId])
  return light
}

/** An icon that sits over a plate: white on dark food, dark on a white plate and once the plate has scrolled away from under it. */
export function IconOverPlate({
  plateRef,
  children,
  ...button
}: { plateRef?: React.RefObject<HTMLElement | null> } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const ref = useRef<HTMLButtonElement>(null)
  const [onFood, setOnFood] = useState(Boolean(plateRef))
  useEffect(() => {
    if (!plateRef) return
    let frame = 0
    const check = () => {
      cancelAnimationFrame(frame)
      // Two frames: the plate itself moves one frame after the scroll.
      frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => {
        const icon = ref.current?.getBoundingClientRect()
        const plate = plateRef.current?.getBoundingClientRect()
        if (!icon || !plate) return
        const dx = icon.x + icon.width / 2 - (plate.x + plate.width / 2)
        const dy = icon.y + icon.height / 2 - (plate.y + plate.height / 2)
        setOnFood(Math.hypot(dx, dy) < plate.width / 2 && plateRef.current?.dataset.light === undefined)
      })))
    }
    const settled = window.setTimeout(check, 420) // once the plate has slid into place
    window.addEventListener('scroll', check, true)
    const plateChanged = new MutationObserver(check)
    if (plateRef.current) plateChanged.observe(plateRef.current, { attributeFilter: ['data-light'] })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(settled)
      plateChanged.disconnect()
      window.removeEventListener('scroll', check, true)
    }
  }, [plateRef])
  return (
    <button ref={ref} type="button" {...button} className={ICON_BUTTON} style={onFood ? { color: '#fff' } : undefined}>
      {children}
    </button>
  )
}

export function BackButton({ onClick, plateRef }: { onClick: () => void; plateRef?: React.RefObject<HTMLElement | null> }) {
  return (
    <IconOverPlate plateRef={plateRef} onClick={onClick} aria-label="Back">
      <ArrowLeft size={21} strokeWidth={1.5} />
    </IconOverPlate>
  )
}

/**
 * For the small title bar at the top of a page: how solid it is, and whether
 * the big title has gone under it. Follows whichever parent scrolls.
 */
export function useTitleBar(titleRef: React.RefObject<HTMLElement | null>, ready: boolean) {
  const barRef = useRef<HTMLDivElement>(null)
  const [bar, setBar] = useState({ solid: 0, past: false })
  useEffect(() => {
    const title = titleRef.current
    if (!ready || !title) return
    let scroller = title.parentElement
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
    if (!scroller) return
    const update = () => {
      const height = barRef.current?.offsetHeight ?? 64
      const above = scroller.getBoundingClientRect().top
      const { top, bottom } = title.getBoundingClientRect()
      // Turns solid just before the title reaches it, so nothing slides under the clock.
      const next = { solid: Math.min(1, scroller.scrollTop / 12, Math.max(0, (height + 14 - (top - above)) / 14)), past: bottom - above < height - 2 }
      setBar((now) => (now.solid === next.solid && now.past === next.past ? now : next))
    }
    update()
    scroller.addEventListener('scroll', update, { passive: true })
    return () => scroller.removeEventListener('scroll', update)
  }, [titleRef, ready])
  return { ...bar, barRef }
}

/** ["Stove", "Oven"] → "Needs a stove and an oven" */
export function appliancesNeeded(appliances?: string[] | null) {
  const names = (appliances ?? []).map((name) => {
    const lower = name.toLowerCase()
    return `${/^[aeiou]/.test(lower) ? 'an' : 'a'} ${lower}`
  })
  if (names.length === 0) return undefined
  return `Needs ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`}`
}

type SaveProps = { saved: boolean; canSave: boolean; onSave: () => void }

/** Save at the top of an unlocked recipe. Locked ones have it at the bottom, beside Unlock. */
export function SaveIcon({ saved, canSave, onSave, plateRef }: SaveProps & { plateRef?: React.RefObject<HTMLElement | null> }) {
  return (
    <IconOverPlate plateRef={plateRef} onClick={onSave} aria-pressed={saved} aria-label={saved ? 'Saved' : 'Save'}>
      <Bookmark size={20} strokeWidth={1.5} fill={saved ? 'currentColor' : 'none'} className={!saved && !canSave ? 'opacity-40' : ''} />
    </IconOverPlate>
  )
}

/** At the bottom of a locked recipe. Solid behind it, so no text shows under the buttons. */
export function UnlockBar({
  saved,
  canSave,
  onSave,
  unlocking = false,
  canUnlock,
  onUnlock,
}: SaveProps & { unlocking?: boolean; canUnlock: boolean; onUnlock: () => void }) {
  return (
    <div className="flex items-center gap-2 bg-[linear-gradient(to_top,var(--background)_70%,transparent)] px-6 pt-10 pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.75rem))]">
      <button
        type="button"
        onClick={onSave}
        aria-pressed={saved}
        className={`pointer-events-auto flex h-13 flex-1 items-center justify-center gap-2 rounded-full border border-border bg-background text-[15px] text-foreground ${!saved && !canSave ? 'opacity-50' : ''}`}
      >
        {saved ? 'Saved' : 'Save'}
      </button>
      <button
        type="button"
        onClick={onUnlock}
        disabled={unlocking}
        aria-label={canUnlock ? 'Unlock this recipe' : 'Out of unlocks'}
        className={`pointer-events-auto flex h-13 flex-1 items-center justify-center rounded-full bg-foreground text-[15px] text-background ${!canUnlock ? 'opacity-50' : ''}`}
      >
        {unlocking ? <BobbingDots /> : 'Unlock'}
      </button>
    </div>
  )
}

/** Darkens the top of a plate so the phone's clock and the icons stay readable. It belongs to the plate, so it scrolls away with it. */
export function PlateShade({ show = true }: { show?: boolean }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 top-[40cqw] h-36 bg-gradient-to-b from-black/65 via-black/35 to-transparent transition-opacity duration-300 ${show ? 'opacity-100' : 'opacity-0'}`}
    />
  )
}

/** The whole photo, growing out of the plate at the top. Tap anywhere to go back. */
export function FullPhoto({
  open,
  onClose,
  image,
  title,
  caption,
}: {
  open: boolean
  onClose: () => void
  image: string
  title: string
  caption: string
}) {
  useEffect(() => {
    if (!open) return
    document.body.setAttribute('data-photo-open', '')
    return () => document.body.removeAttribute('data-photo-open')
  }, [open])

  return (
    <AnimatePresence>
      {open && (
        <motion.button
          type="button"
          key="full-photo"
          aria-label="Close photo"
          onClick={onClose}
          initial={{ clipPath: 'circle(54cqw at 50% 13cqw)', opacity: 0 }}
          animate={{ clipPath: 'circle(250cqw at 50% 13cqw)', opacity: 1 }}
          exit={{ clipPath: 'circle(54cqw at 50% 13cqw)', opacity: 0 }}
          transition={{ duration: 0.42, ease: [0.3, 0, 0.1, 1], opacity: { duration: 0.2 } }}
          className="fixed inset-0 z-40 block overflow-hidden bg-black text-left"
        >
          <Image src={image} alt={title} fill className="object-cover" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40" />
          <span className="absolute inset-x-6 bottom-[calc(2rem+env(safe-area-inset-bottom))] text-white">
            <span className="block font-serif text-[2.5rem] font-light leading-[1.04] tracking-tight text-balance">{title}</span>
            <span className="mt-3 block font-facts text-[15px] font-light text-white/80">{caption}</span>
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
