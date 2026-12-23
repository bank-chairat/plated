'use client'

import Image from 'next/image'
import { motion } from 'framer-motion'

import GroceryLine from '@/components/groceries/grocery-line'
import { FACTS } from '@/components/recipe-parts'
import SwipeableRow from '@/components/swipeable-row'
import { amountInWords, formatBaseAmount } from '@/lib/groceries/groceries-utils'
import type { BoughtItem, GroceryItem, PlannedRecipe, PlannedShoppingItem } from '@/lib/groceries/groceries-types'

type Props = {
  recipes: PlannedRecipe[]
  items: PlannedShoppingItem[]
  otherItems: GroceryItem[]
  bought: BoughtItem[]
  onPressRecipe: (recipe: PlannedRecipe) => void
  onBuyPlanned: (item: PlannedShoppingItem, recipeId: string) => void
  onBuyOther: (item: GroceryItem) => void
  onUndo: (item: BoughtItem) => void
  onDeleteOther: (item: GroceryItem) => void
}

type Line = { key: string; name: string; amount: string; bought: boolean; onPress: () => void; onRemove?: () => void }

const byName = (a: Line, b: Line) => a.name.localeCompare(b.name)
const labelFor = (line: Line) => (line.bought ? `Put ${line.name} back on the list` : `Mark ${line.name} as bought`)

/** Each planned dish as a big plate with what it still needs beside it, then everything else. */
export default function PlanPlates({ recipes, items, otherItems, bought, onPressRecipe, onBuyPlanned, onBuyOther, onUndo, onDeleteOther }: Props) {
  const done = (recipeId: string | null): Line[] =>
    bought
      .filter((item) => item.recipeId === recipeId)
      .map((item) => ({ key: `bought-${item.pantryId}`, name: item.name, amount: item.amount, bought: true, onPress: () => onUndo(item) }))

  const others: Line[] = [
    ...otherItems.map((item) => ({
      key: item.id,
      name: item.name,
      amount: amountInWords(item.quantity, item.unit),
      bought: false,
      onPress: () => onBuyOther(item),
      onRemove: () => onDeleteOther(item),
    })),
    ...done(null),
  ].sort(byName)

  return (
    <div className="overflow-x-clip [container-type:inline-size]">
      {recipes.map((planned, i) => {
        const right = i % 2 === 1
        const { title, image, plate_image } = planned.recipe
        const needs = items.filter((item) => item.contributions.some((c) => c.mealPlanRecipeId === planned.id))
        // Two dishes can need the same thing. It is listed once, with the full amount, under the first of them.
        const lines: Line[] = [
          ...needs
            .filter((item) => item.contributions[0].mealPlanRecipeId === planned.id)
            .map((item) => ({
              key: item.key,
              name: item.name,
              amount: amountInWords(formatBaseAmount(item.toBuyBase, item.dimension, item.displayUnit)),
              bought: false,
              onPress: () => onBuyPlanned(item, planned.id),
            })),
          ...done(planned.id),
        ].sort(byName)

        return (
          <motion.section
            key={planned.id}
            initial={{ opacity: 0, x: right ? 60 : -60 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: Math.min(i, 3) * 0.08, ease: [0.2, 0.7, 0.2, 1] }}
            className={`flex min-h-[61cqw] items-center gap-[5cqw] ${right ? 'flex-row-reverse' : ''} ${i > 0 ? '-mt-[1cqw]' : ''}`}
          >
            <button
              type="button"
              onClick={() => onPressRecipe(planned)}
              aria-label={`Change ${title}`}
              className={`relative size-[61cqw] shrink-0 overflow-hidden bg-secondary ${plate_image ? 'rounded-full' : 'rounded-[2.5rem]'} ${right ? '-mr-[18cqw]' : '-ml-[18cqw]'}`}
            >
              {(plate_image ?? image) && <Image src={(plate_image ?? image)!} alt="" fill className="object-cover" />}
            </button>

            <div className={`min-w-0 flex-1 py-2 ${right ? 'pl-6' : 'pr-6'}`}>
              <button type="button" onClick={() => onPressRecipe(planned)} className="mb-1.5 block w-full text-left">
                <span className="block font-serif text-xl font-light leading-[1.15] text-foreground text-balance">{title}</span>
                <span className={`mt-1 block ${FACTS}`}>For {planned.selected_servings}</span>
              </button>
              {lines.map((line) => (
                <GroceryLine key={line.key} {...pick(line)} label={labelFor(line)} />
              ))}
              {lines.length === 0 && (
                <p className={`py-1.5 ${FACTS}`}>{needs.length > 0 ? 'The rest is listed above.' : 'You have everything.'}</p>
              )}
            </div>
          </motion.section>
        )
      })}

      {others.length > 0 && (
        <section className="px-6 pt-1">
          {recipes.length > 0 && <h2 className={FACTS}>And also</h2>}
          {others.map((line) => (
            <SwipeableRow
              key={line.key}
              hideStamps
              onSwipeLeft={line.onRemove}
              leftLabel={`Remove ${line.name} from list`}
            >
              <GroceryLine {...pick(line)} large label={labelFor(line)} />
            </SwipeableRow>
          ))}
        </section>
      )}
    </div>
  )
}

const pick = ({ name, amount, bought, onPress }: Line) => ({ name, amount, bought, onPress })
