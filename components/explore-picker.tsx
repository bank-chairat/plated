'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import BottomSheet from '@/components/bottom-sheet'
import RecipeSheetContent from '@/components/recipe-sheet-content'
import { FACTS } from '@/components/recipe-parts'
import { createClient } from '@/lib/supabase/client'

export type Mood = { tag: string; title: string; subtitle: string; photo: string }

type Dish = {
  id: string
  title: string
  image: string
  plate_image?: string | null
  time_minutes: number
  difficulty: string
  tags: string[] | null
  ingredients: { name: string }[] | null
}

type Props = {
  moods: Mood[]
  chosen: string
  userId: string
  onChoose: (tag: string) => void
  onOpen: (tag: string) => void
}

/** Pick a mood and its plate rolls in, or type what you're craving. */
export default function ExplorePicker({ moods, chosen, userId, onChoose, onOpen }: Props) {
  const mood = moods.find((entry) => entry.tag === chosen) ?? moods[0]
  const [text, setText] = useState('')
  const [dishes, setDishes] = useState<Dish[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const words = text.trim().toLowerCase()

  // Only fetched once someone goes to search.
  async function loadDishes() {
    if (dishes) return
    const { data, error } = await createClient().from('recipes').select('*').neq('user_id', userId)
    if (error) console.error('Failed to load dishes for search:', error)
    setDishes((data ?? []) as Dish[])
  }

  const found = useMemo(() => {
    if (!words || !dishes) return []
    const has = (value: string) => value.toLowerCase().includes(words)
    // Names first, then dishes made with it.
    const named = dishes.filter((dish) => has(dish.title))
    const made = dishes.filter((dish) => !named.includes(dish) && (dish.ingredients?.some((item) => has(item.name)) || dish.tags?.some((tag) => has(tag.replace(/-/g, ' ')))))
    return [...named, ...made]
  }, [words, dishes])

  return (
    <div className="relative flex min-h-full flex-col overflow-x-clip [container-type:inline-size]">
      <div className="sticky top-0 z-20 bg-background px-6 pt-3 before:absolute before:inset-x-0 before:bottom-full before:h-[env(safe-area-inset-top)] before:bg-background before:content-['']">
        <div className="flex h-[3.25rem] items-center border-b border-border focus-within:border-foreground">
          <input
            value={text}
            onFocus={loadDishes}
            onChange={(event) => { void loadDishes(); setText(event.target.value) }}
            placeholder="What are you craving?"
            aria-label="Search dishes"
            className="min-w-0 flex-1 bg-transparent font-serif text-[1.625rem] font-light leading-tight tracking-tight text-foreground outline-none placeholder:text-muted-foreground/60"
          />
          {text && (
            <button type="button" onClick={() => setText('')} className="h-11 pl-4 text-[15px] font-light text-muted-foreground">clear</button>
          )}
        </div>
      </div>

      {words ? (
        <ul className="px-6 pb-10 pt-4">
          {found.map((dish) => (
            <li key={dish.id}>
              <button type="button" onClick={() => setOpenId(dish.id)} className="flex w-full items-center gap-4 py-2 text-left">
                <span className={`relative size-[4.5rem] shrink-0 overflow-hidden bg-secondary ${dish.plate_image ? 'rounded-full' : 'rounded-2xl'}`}>
                  <Image src={dish.plate_image || dish.image} alt="" fill sizes="72px" className="object-cover" />
                </span>
                <span className="min-w-0">
                  <span className="block font-serif text-xl font-light leading-tight text-foreground text-balance">{dish.title}</span>
                  <span className={`mt-1 block ${FACTS}`}>{dish.time_minutes} min, {dish.difficulty.toLowerCase()}</span>
                </span>
              </button>
            </li>
          ))}
          {dishes && found.length === 0 && (
            <li className="pt-4 text-[15px] font-light text-muted-foreground">Nothing with “{text.trim()}” yet.</li>
          )}
        </ul>
      ) : (
        <>
          <div className="relative flex flex-1 flex-col justify-center pb-16 pt-4">
            {/* Half a plate at the edge, clear of the words. */}
            <button type="button" onClick={() => onOpen(mood.tag)} aria-hidden tabIndex={-1} className="absolute left-[65cqw] top-1/2 -mt-8 size-[94cqw] -translate-y-1/2">
              <AnimatePresence initial={false}>
                <motion.span
                  key={mood.tag}
                  initial={{ x: '50%', rotate: 80, opacity: 0 }}
                  animate={{ x: '0%', rotate: 0, opacity: 1 }}
                  exit={{ x: '50%', rotate: 80, opacity: 0 }}
                  transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
                  className="absolute inset-0 overflow-hidden rounded-full shadow-[0_18px_40px_rgba(0,0,0,0.14)]"
                >
                  <Image src={mood.photo} alt="" fill className="object-cover" />
                </motion.span>
              </AnimatePresence>
            </button>

            <ul className="relative w-[62cqw] pl-6">
              {moods.map((entry) => {
                const on = entry.tag === mood.tag
                return (
                  <li key={entry.tag}>
                    <button type="button" aria-pressed={on} onClick={() => (on ? onOpen(entry.tag) : onChoose(entry.tag))} className="w-full py-[clamp(0.6rem,2.3dvh,1.35rem)] text-left">
                      <span className={`block whitespace-nowrap font-serif text-[min(6.8cqw,2.1rem)] font-light leading-[1.2] tracking-tight transition-colors duration-300 ${on ? 'text-foreground' : 'text-muted-foreground/60'}`}>{entry.title}</span>
                      <span className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${on ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                        <span className={`overflow-hidden ${FACTS}`}>{entry.subtitle}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-lg justify-end px-6">
            <button type="button" onClick={() => onOpen(mood.tag)} className="pointer-events-auto flex h-11 items-center gap-1.5 text-[15px] text-foreground">
              See the dishes
              <ArrowRight size={16} strokeWidth={1.5} />
            </button>
          </div>
        </>
      )}

      {/* Its own page on top, so going back finds the search where you left it. */}
      <BottomSheet open={Boolean(openId)} onClose={() => setOpenId(null)} page>
        {openId && <RecipeSheetContent recipeId={openId} viewerId={userId} onBack={() => setOpenId(null)} />}
      </BottomSheet>
    </div>
  )
}
