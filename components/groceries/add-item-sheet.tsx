'use client'

import { useState } from 'react'

import BottomSheet from '@/components/bottom-sheet'
import { FACTS } from '@/components/recipe-parts'
import { INGREDIENT_CATALOG } from '@/lib/ingredient-catalog'
import { groupByCategory } from '@/lib/groceries/groceries-utils'

type CatalogIngredient = { name: string; category: string }

type Props = {
  open: boolean
  placeholder: string
  zIndexBase?: number
  activeNames: Set<string>
  onClose: () => void
  /** Leave out where scanning makes no sense. */
  onOpenScanner?: () => void
  onIngredientPress: (ingredient: CatalogIngredient) => void
}

/** Pick by tapping a word. Type to find it, or to add something that isn't listed. */
export default function AddItemSheet({ open, placeholder, zIndexBase, activeNames, onClose, onOpenScanner, onIngredientPress }: Props) {
  const [text, setText] = useState('')
  const typed = text.trim()
  const found = INGREDIENT_CATALOG.filter((item) => item.name.toLowerCase().includes(typed.toLowerCase()))
  const exact = found.some((item) => item.name.toLowerCase() === typed.toLowerCase())

  function choose(item: CatalogIngredient) {
    setText('')
    onIngredientPress(item)
  }

  return (
    <BottomSheet zIndexBase={zIndexBase} open={open} onClose={() => { setText(''); onClose() }} fullHeight contentClassName="px-6 pb-10">
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        aria-label="Find an ingredient"
        className="w-full border-b border-border bg-transparent pb-3 pt-2 font-serif text-[1.75rem] font-light tracking-tight text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-foreground"
      />
      {onOpenScanner ? <div data-needs-camera className="flex justify-end">
        <button type="button" onClick={onOpenScanner} className="h-12 text-[15px] font-light text-foreground">Scan a barcode →</button>
      </div> : <div className="h-5" />}

      {typed && !exact && (
        <button type="button" onClick={() => choose({ name: typed[0].toUpperCase() + typed.slice(1), category: 'Other' })} className="mb-4 block min-h-11 text-left font-serif text-2xl font-light text-foreground">
          Add “{typed}”
        </button>
      )}

      {[...groupByCategory(found).entries()].map(([category, items]) => (
        <section key={category} className="mb-5">
          <h2 className={FACTS}>{category}</h2>
          <div className="flex flex-wrap gap-x-5">
            {items.map((item) => {
              const added = activeNames.has(item.name.toLowerCase())
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => choose(item)}
                  className={`min-h-11 font-serif text-[1.375rem] font-light tracking-tight decoration-1 ${added ? 'text-muted-foreground/60 line-through' : 'text-foreground'}`}
                >
                  {item.name}
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </BottomSheet>
  )
}
