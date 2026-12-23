'use client'

import Image from 'next/image'

import GroceryLine from '@/components/groceries/grocery-line'
import { FACTS } from '@/components/recipe-parts'
import { amountInWords } from '@/lib/groceries/groceries-utils'
import type { DishForItem, PantryItem } from '@/lib/groceries/groceries-types'

const daysLeft = (days: number | null | undefined) => (days == null ? '' : days <= 0 ? 'today' : `${days} ${days === 1 ? 'day' : 'days'}`)
const whenBad = (days: number | null | undefined) => (days == null ? '' : days <= 0 ? 'use today' : `${daysLeft(days)} left`)

type Props = {
  items: PantryItem[]
  /** What goes bad first, when that is soon, and a dish that uses it. */
  useFirst: PantryItem | null
  dish: DishForItem | null
  removingIds: Set<string>
  onPress: (item: PantryItem) => void
  onOpenDish: (recipeId: string) => void
}

/** What is at home, soonest to go bad on top. */
export default function PantryList({ items, useFirst, dish, removingIds, onPress, onOpenDish }: Props) {
  const picture = dish?.plate_image ?? dish?.image
  return (
    <div className="overflow-x-clip [container-type:inline-size]">
      {useFirst && (
        <section className={`flex items-center gap-[4cqw] pl-6 ${picture ? 'min-h-[57cqw]' : 'py-6 pr-6'}`}>
          <button type="button" onClick={() => (dish ? onOpenDish(dish.id) : onPress(useFirst))} className="min-w-0 flex-1 text-left">
            <span className={`block ${FACTS}`}>Use first</span>
            <span className="my-1 block break-words font-serif text-[2.5rem] font-light leading-[1.04] tracking-tight text-foreground">{useFirst.name}</span>
            <span className={`block leading-snug text-pretty ${FACTS}`}>
              {useFirst.expires_in_days! <= 0 ? 'Best today.' : `${daysLeft(useFirst.expires_in_days)} left.`}
              {dish && ` Good in ${dish.title}.`}
            </span>
          </button>
          {dish && picture && (
            <button
              type="button"
              onClick={() => onOpenDish(dish.id)}
              aria-label={`Open ${dish.title}`}
              className={`relative -mr-[14cqw] size-[57cqw] shrink-0 overflow-hidden bg-secondary ${dish.plate_image ? 'rounded-full' : 'rounded-[2.5rem]'}`}
            >
              <Image src={picture} alt="" fill className="object-cover" />
            </button>
          )}
        </section>
      )}

      <ul className="px-6 pt-4">
        {items.map((item) => (
          <li key={item.id} className={`overflow-hidden transition-all duration-[260ms] ease-in ${removingIds.has(item.id) ? 'max-h-0 opacity-0' : 'max-h-24'}`}>
            <GroceryLine
              large
              name={item.name}
              label={`Remove ${item.name} from home`}
              onPress={() => onPress(item)}
              beside={amountInWords(item.quantity, item.unit)}
              amount={whenBad(item.expires_in_days)}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
