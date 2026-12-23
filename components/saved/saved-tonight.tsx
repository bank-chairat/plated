'use client'

import Image from 'next/image'
import { MoreHorizontal } from 'lucide-react'
import { FACTS, SECTION_TITLE } from '@/components/recipe-parts'
import type { SavedItem } from '@/lib/saved/saved-types'

const FEW = 3 // still an easy stop at the store

const toBuy = (item: SavedItem) => item.ingredientCount - Math.round((item.matchPercent / 100) * item.ingredientCount)

function buyWords(item: SavedItem) {
  const missing = toBuy(item)
  if (missing === 0) return 'everything at home'
  return `${missing <= FEW ? 'only ' : ''}${missing} to buy`
}

type Props = {
  items: SavedItem[]
  onOpen: (item: SavedItem) => void
  onMore: (item: SavedItem) => void
}

/** Saved dishes sorted by what's already in the kitchen, with the closest one big at the top. */
export default function SavedTonight({ items, onOpen, onMore }: Props) {
  const sorted = [...items].sort((a, b) => toBuy(a) - toBuy(b) || a.recipe.time_minutes - b.recipe.time_minutes)
  const [best, ...rest] = sorted
  const pinned = rest.filter((item) => item.pinned)
  const others = rest.filter((item) => !item.pinned)
  const groups = [
    { title: 'Pinned', items: pinned },
    { title: 'Also ready', items: others.filter((item) => toBuy(item) === 0) },
    { title: 'A few things to buy', items: others.filter((item) => toBuy(item) > 0 && toBuy(item) <= FEW) },
    { title: 'Needs a grocery run', items: others.filter((item) => toBuy(item) > FEW) },
  ].filter((group) => group.items.length > 0)

  const more = (item: SavedItem) => (
    <button type="button" onClick={() => onMore(item)} aria-label={`Options for ${item.recipe.title}`} className="flex size-11 shrink-0 items-center justify-center text-muted-foreground">
      <MoreHorizontal size={20} strokeWidth={1.5} />
    </button>
  )

  return (
    <div className="overflow-x-clip pb-10">
      <section>
        <h2 className={`px-6 pt-6 ${SECTION_TITLE}`}>{toBuy(best) <= FEW ? 'Cook tonight' : 'Closest to ready'}</h2>
        <div className="mt-4 flex items-center gap-[5cqw]">
          <button
            type="button"
            onClick={() => onOpen(best)}
            aria-label={`Open ${best.recipe.title}`}
            className={`relative -ml-[16.5cqw] size-[63cqw] shrink-0 overflow-hidden bg-secondary shadow-[0_18px_40px_rgba(0,0,0,0.14)] ${best.recipe.plate_image ? 'rounded-full' : 'rounded-[2.5rem]'}`}
          >
            <Image src={best.recipe.plate_image || best.recipe.image} alt="" fill className="object-cover" />
          </button>
          <div className="min-w-0 flex-1 pr-6">
            <button type="button" onClick={() => onOpen(best)} className="block text-left font-serif text-[1.55rem] font-light leading-[1.12] tracking-tight text-foreground text-balance">
              {best.recipe.title}
            </button>
            <p className={`mt-2.5 ${FACTS}`}>
              {best.recipe.time_minutes} min
              <span className="block">{buyWords(best)}</span>
            </p>
            <div className="-ml-3">{more(best)}</div>
          </div>
        </div>
      </section>

      {groups.map((group) => (
        <section key={group.title} className="px-6 pt-10">
          <h2 className={SECTION_TITLE}>{group.title}</h2>
          <ul className="mt-4 flex flex-col gap-5">
            {group.items.map((item) => (
              <li key={item.id} className="-mr-3 flex items-center">
                <button type="button" onClick={() => onOpen(item)} className="flex min-w-0 flex-1 items-center gap-5 text-left">
                  <span className={`relative block size-[22cqw] max-h-28 max-w-28 shrink-0 overflow-hidden bg-secondary ${item.recipe.plate_image ? 'rounded-full' : 'rounded-3xl'}`}>
                    <Image src={item.recipe.plate_image || item.recipe.image} alt="" fill className="object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-xl font-light leading-[1.15] tracking-tight text-foreground text-balance">{item.recipe.title}</span>
                    <span className={`mt-1 block ${FACTS}`}>
                      {item.recipe.time_minutes} min, {buyWords(item)}
                    </span>
                  </span>
                </button>
                {more(item)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
