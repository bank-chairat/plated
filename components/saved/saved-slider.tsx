'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { MoreHorizontal } from 'lucide-react'
import { FACTS } from '@/components/recipe-parts'
import type { SavedItem } from '@/lib/saved/saved-types'

type Props = {
  items: SavedItem[]
  onOpen: (item: SavedItem) => void
  onMore: (item: SavedItem) => void
}

/** A folder: one big plate at a time, sliding sideways. */
export default function SavedSlider({ items, onOpen, onMore }: Props) {
  const row = useRef<HTMLUListElement>(null)
  const [index, setIndex] = useState(0)
  const at = Math.min(index, items.length - 1)
  const item = items[at]

  function handleScroll() {
    const list = row.current
    if (!list) return
    const middle = list.scrollLeft + list.clientWidth / 2
    let nearest = 0
    let distance = Infinity
    Array.from(list.children).forEach((child, i) => {
      const plate = child as HTMLElement
      const gap = Math.abs(plate.offsetLeft + plate.offsetWidth / 2 - middle)
      if (gap < distance) { distance = gap; nearest = i }
    })
    setIndex(nearest)
  }

  const slideTo = (i: number) => {
    const plate = row.current?.children[i] as HTMLElement | undefined
    if (plate && row.current) row.current.scrollTo({ left: plate.offsetLeft + plate.offsetWidth / 2 - row.current.clientWidth / 2, behavior: 'smooth' })
  }

  // A mouse can't swipe, so let it drag the plates.
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!drag.current || !row.current) return
      const by = e.clientX - drag.current.x
      if (Math.abs(by) > 6) drag.current.moved = true
      row.current.style.scrollSnapType = 'none'
      row.current.scrollLeft = drag.current.left - by
    }
    const up = (e: PointerEvent) => {
      if (!drag.current || !row.current) return
      const by = e.clientX - drag.current.x
      const from = drag.current
      if (from.moved) {
        const width = (row.current.children[0] as HTMLElement).offsetWidth
        const start = Math.round(from.left / width)
        slideTo(Math.max(0, Math.min(items.length - 1, start + (by < -40 ? 1 : by > 40 ? -1 : 0))))
      }
      window.setTimeout(() => {
        drag.current = null
        if (row.current) row.current.style.scrollSnapType = ''
      }, from.moved ? 420 : 0)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [items.length])

  return (
    <div className="flex flex-1 flex-col pb-10 pt-8 text-center">
      <ul
        ref={row}
        onScroll={handleScroll}
        onPointerDown={(e) => { if (e.pointerType === 'mouse') drag.current = { x: e.clientX, left: row.current?.scrollLeft ?? 0, moved: false } }}
        className="relative flex snap-x snap-mandatory overflow-x-auto px-[9cqw] pb-12 pt-1 [scrollbar-width:none]"
      >
        {items.map((entry, i) => (
          <li key={entry.id} className="w-[82cqw] shrink-0 snap-center">
            <button
              type="button"
              draggable={false}
              onClick={() => { if (!drag.current?.moved) (i === at ? onOpen(entry) : slideTo(i)) }}
              aria-label={i === at ? `Open ${entry.recipe.title}` : entry.recipe.title}
              className={`relative block aspect-square w-full overflow-hidden bg-secondary shadow-[0_18px_40px_rgba(0,0,0,0.14)] transition-transform duration-300 ${entry.recipe.plate_image ? 'rounded-full' : 'rounded-[2.5rem]'} ${i === at ? '' : 'scale-[0.86]'}`}
            >
              <Image src={entry.recipe.plate_image || entry.recipe.image} alt="" fill draggable={false} className="pointer-events-none object-cover" />
            </button>
          </li>
        ))}
      </ul>

      <div key={item.id} className="px-6 animate-in fade-in duration-300">
        <h2 className="font-serif text-[2.1rem] font-light leading-[1.06] tracking-tight text-foreground text-balance">{item.recipe.title}</h2>
        <p className={`mt-2.5 ${FACTS}`}>
          {item.recipe.time_minutes} min, {Math.round((item.matchPercent / 100) * item.ingredientCount)} of {item.ingredientCount} at home
        </p>
      </div>

      <button type="button" onClick={() => onMore(item)} aria-label={`Options for ${item.recipe.title}`} className="mx-auto mt-2 flex size-11 items-center justify-center text-muted-foreground">
        <MoreHorizontal size={20} strokeWidth={1.5} />
      </button>
    </div>
  )
}
