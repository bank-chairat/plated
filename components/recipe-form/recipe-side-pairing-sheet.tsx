import Image from 'next/image'
import BottomSheet from '@/components/bottom-sheet'
import { FACTS } from '@/components/recipe-parts'
import type { PairingRecipe } from '@/components/recipe-form/types'

type Props = {
  open: boolean
  userId: string
  searchQuery: string
  searchResults: PairingRecipe[]
  loading: boolean
  onClose: () => void
  onSearchQueryChange: (value: string) => void
  onRecipePicked: (recipe: PairingRecipe) => void
}

/** Pick from your own recipes and the ones you saved. */
export default function RecipeSidePairingSheet({ open, userId, searchQuery, searchResults, loading, onClose, onSearchQueryChange, onRecipePicked }: Props) {
  return (
    <BottomSheet zIndexBase={70} open={open} onClose={onClose} fullHeight contentClassName="px-6 pb-10">
      <input
        value={searchQuery}
        onChange={(event) => onSearchQueryChange(event.target.value)}
        placeholder="What goes with it?"
        aria-label="Search your dishes"
        className="w-full border-b border-border bg-transparent pb-3 pt-2 font-serif text-[1.75rem] font-light tracking-tight text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-foreground"
      />
      <ul className="pt-4">
        {searchResults.map((recipe) => (
          <li key={recipe.id}>
            <button type="button" onClick={() => onRecipePicked(recipe)} className="flex w-full items-center gap-4 py-2 text-left">
              <span className="relative size-[4.5rem] shrink-0 overflow-hidden rounded-full bg-secondary">{recipe.image && <Image src={recipe.image} alt="" fill className="object-cover" />}</span>
              <span className="min-w-0">
                <span className="block font-serif text-xl font-light leading-tight text-foreground text-balance">{recipe.title}</span>
                <span className={`mt-1 block ${FACTS}`}>{recipe.user_id === userId ? 'Yours' : recipe.ownerName}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!loading && searchResults.length === 0 && <p className={`pt-1 ${FACTS}`}>{searchQuery.trim() ? 'No dish by that name.' : 'Save a dish first, then pair it here.'}</p>}
    </BottomSheet>
  )
}
