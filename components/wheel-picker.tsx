'use client'

import { useEffect, useRef } from 'react'

type Option = { label: string; value: number }

type Props = {
  options: Option[]
  value: number
  onChange: (value: number) => void
  itemHeight?: number
  visibleCount?: number
}

/** iOS-style scrollable wheel: snaps to the option nearest the center as
 * you scroll or fling, and re-centers on the current value whenever the
 * sheet it lives in is (re)mounted. Tapping any row scrolls it to center. */
export default function WheelPicker({ options, value, onChange, itemHeight = 44, visibleCount = 5 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const scrollTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const padding = Math.floor(visibleCount / 2) * itemHeight

  // Center on the current value once, when this picker first mounts
  // (e.g. each time the sheet opens) — not on every value change, since
  // scrolling itself drives value changes and re-centering mid-scroll
  // would fight the user's gesture.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const idx = Math.max(0, options.findIndex((o) => o.value === value))
    el.scrollTop = idx * itemHeight
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function settleOnNearest() {
    const el = containerRef.current
    if (!el) return
    const idx = Math.round(el.scrollTop / itemHeight)
    const clamped = Math.min(options.length - 1, Math.max(0, idx))
    const option = options[clamped]
    el.scrollTo({ top: clamped * itemHeight, behavior: 'smooth' })
    if (option && option.value !== value) onChange(option.value)
  }

  function handleScroll() {
    if (scrollTimeout.current) clearTimeout(scrollTimeout.current)
    // Debounced "scroll end" — there's no cross-browser scrollend event
    // support yet, so settle a beat after the last scroll event instead.
    scrollTimeout.current = setTimeout(settleOnNearest, 120)
  }

  function handleTap(option: Option, idx: number) {
    const el = containerRef.current
    if (!el) return
    el.scrollTo({ top: idx * itemHeight, behavior: 'smooth' })
    onChange(option.value)
  }

  return (
    <div className="relative select-none">
      <div
        className="pointer-events-none absolute inset-x-4 top-1/2 -translate-y-1/2 rounded-xl bg-secondary/60"
        style={{ height: itemHeight }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-background to-transparent"
        style={{ height: padding }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-background to-transparent"
        style={{ height: padding }}
      />
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="overflow-y-auto snap-y snap-mandatory [&::-webkit-scrollbar]:hidden"
        style={{ height: itemHeight * visibleCount, paddingTop: padding, paddingBottom: padding, scrollbarWidth: 'none' }}
      >
        {options.map((option, idx) => (
          <div
            key={option.value}
            onClick={() => handleTap(option, idx)}
            className="flex items-center justify-center snap-center cursor-pointer"
            style={{ height: itemHeight }}
          >
            <span className={`text-lg transition-colors ${option.value === value ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
              {option.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
