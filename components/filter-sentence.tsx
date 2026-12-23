'use client'

import { Fragment, useEffect, useRef } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion } from 'framer-motion'
import { FACTS } from '@/components/recipe-parts'

export type FilterWord = {
  key: string
  /** What it says now, such as "Italian or Asian" or "any cuisine". */
  text: string
  /** False while it still says "any…". */
  chosen: boolean
  /** Choices shown underneath when it's tapped. */
  content: React.ReactNode
}

type Dish = { id: string; title: string; image: string; plate_image?: string | null; time_minutes: number }

/**
 * All the filters as one sentence. Tap an underlined word and its choices
 * show below; otherwise that space shows the dishes the sentence leads to.
 */
export default function FilterSentence({
  words,
  activeKey,
  onActiveChange,
  dishes,
}: {
  words: Record<string, FilterWord>
  activeKey: string | null
  onActiveChange: (key: string | null) => void
  dishes: Dish[]
}) {
  const word = (key: string) => {
    const { text, chosen } = words[key]
    const active = activeKey === key
    const toggle = () => onActiveChange(active ? null : key)
    // While one word is being changed, the rest of the sentence steps back.
    const look = active
      ? 'text-foreground decoration-foreground'
      : activeKey
        ? chosen
          ? 'text-foreground/45 decoration-foreground/30'
          : 'text-foreground/25 decoration-transparent'
        : chosen
          ? 'text-foreground decoration-foreground'
          : 'text-muted-foreground decoration-foreground/30'
    // A span, not a button, so long choices can wrap like the rest of the sentence.
    return (
      <span
        role="button"
        tabIndex={0}
        aria-expanded={active}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          toggle()
        }}
        className={`cursor-pointer py-1.5 underline decoration-1 underline-offset-[7px] outline-none transition-colors duration-300 [text-decoration-skip-ink:none] focus-visible:decoration-2 ${look}`}
      >
        {/* Short phrases stay together, and "nut-free" never splits at its hyphen */}
        {(text.length < 16 ? [text] : text.split(' ')).map((part, i) => (
          <Fragment key={i}>
            {i > 0 && ' '}
            <span className="whitespace-nowrap">{part}</span>
          </Fragment>
        ))}
      </span>
    )
  }

  const active = activeKey ? words[activeKey] : null

  // On short phones the choices open below the edge, so bring them up.
  const below = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!activeKey) return
    const timeout = window.setTimeout(() => below.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 200)
    return () => window.clearTimeout(timeout)
  }, [activeKey])

  return (
    <div className="flex min-h-full flex-col">
      <p className={`pt-2 font-serif text-[1.85rem] font-light leading-[1.6] tracking-tight transition-colors duration-300 ${activeKey ? 'text-foreground/25' : 'text-foreground'}`}>
        Show me {word('difficulty')} {word('mealType')} from {word('cuisine')}, ready in {word('cookingTime')}.{' '}
        {word('dietary')}, {word('spiceLevel')}, {word('nutrition')}. Made with {word('appliances')}, using{' '}
        {word('ownedPercent')} of what I have and {word('ingredients')}.
      </p>

      <div ref={below} className="mt-6 min-h-52 pb-4">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeKey ?? 'dishes'}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            {active ? (
              active.content
            ) : dishes.length > 0 ? (
              <ul className="-mx-6 flex gap-4 overflow-x-auto px-6 [scrollbar-width:none]">
                  {dishes.map((dish) => (
                    <motion.li key={dish.id} layout transition={{ duration: 0.3 }} className="w-28 shrink-0">
                      <span className={`relative block aspect-square w-full overflow-hidden bg-secondary ${dish.plate_image ? 'rounded-full' : 'rounded-3xl'}`}>
                        <Image src={dish.plate_image || dish.image} alt="" fill className="object-cover" />
                      </span>
                      <span className="mt-2.5 block font-serif text-[15px] font-light leading-tight text-foreground text-balance">{dish.title}</span>
                      <span className="mt-0.5 block font-facts text-[13px] font-light text-muted-foreground">{dish.time_minutes} min</span>
                    </motion.li>
                  ))}
                </ul>
            ) : (
              <p className={FACTS}>Nothing fits all of that. Try loosening a word.</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
