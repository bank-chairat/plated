import Image from 'next/image'
import { FACTS } from '@/components/recipe-parts'

type ListedRecipe = { id: string; title: string; image: string; plate_image?: string | null }

/** A cook's recipes, read like a menu: plate, name, one line of facts. */
export default function ProfileRecipeList<T extends ListedRecipe>({ recipes, facts, onOpen }: { recipes: T[]; facts: (recipe: T) => string; onOpen: (id: string) => void }) {
  return (
    <ul className="flex flex-col gap-6">
      {recipes.map((recipe) => (
        <li key={recipe.id}>
          <button type="button" onClick={() => onOpen(recipe.id)} className="flex w-full items-center gap-5 text-left">
            <span className={`relative block aspect-square w-[36%] max-w-40 shrink-0 overflow-hidden bg-secondary ${recipe.plate_image ? 'rounded-full' : 'rounded-[2rem]'}`}>
              {recipe.image && <Image src={recipe.plate_image || recipe.image} alt="" fill className="object-cover" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-serif text-[1.4rem] font-light leading-[1.15] tracking-tight text-foreground text-balance">{recipe.title}</span>
              <span className={`mt-1.5 block ${FACTS}`}>{facts(recipe)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
