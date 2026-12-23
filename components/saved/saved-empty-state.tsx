'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { SaveFolder, SavedFilter } from '@/lib/saved/saved-types'

type Props = {
  totalSaved: number
  selectedFolder: SaveFolder | null
  filter: SavedFilter
  onShowAll: () => void
}

export default function SavedEmptyState({ totalSaved, selectedFolder, filter, onShowAll }: Props) {
  const nothing = totalSaved === 0
  const [title, words] = nothing
    ? ['An empty table', 'Dishes you save on Discover land here.']
    : selectedFolder
      ? ['Nothing here yet', 'Tap the dots next to any dish to move it here.']
      : [`Nothing ${filter}`, `None of your saved dishes are ${filter}.`]

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-10 text-center">
      {/* The same empty plate as the finding screen */}
      <span aria-hidden className="relative mb-8 size-[46cqw] rounded-full border border-border">
        <span className="absolute inset-[13%] rounded-full border border-border" />
      </span>
      <p className="font-serif text-3xl font-light tracking-tight text-foreground text-balance">{title}</p>
      <p className="mt-2 max-w-[28ch] text-[15px] font-light leading-relaxed text-muted-foreground">{words}</p>
      {nothing && (
        <Link href="/discover" className="mt-4 flex h-11 items-center gap-1.5 text-[15px] text-foreground">
          Find something <ArrowRight size={16} strokeWidth={1.5} />
        </Link>
      )}
      {!nothing && selectedFolder && (
        <button type="button" onClick={onShowAll} className="mt-4 flex h-11 items-center gap-1.5 text-[15px] text-foreground">
          See your dishes <ArrowRight size={16} strokeWidth={1.5} />
        </button>
      )}
    </div>
  )
}
