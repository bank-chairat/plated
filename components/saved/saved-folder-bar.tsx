'use client'

import { useEffect, useRef } from 'react'
import { MoreHorizontal, Plus } from 'lucide-react'
import type { SaveFolder, SavedFilter } from '@/lib/saved/saved-types'

type Props = {
  folders: SaveFolder[]
  selectedFolderId: string | null
  filter: SavedFilter
  /** Only offered when there is something of both kinds. */
  showLockWords: boolean
  onSelectFolder: (folderId: string | null) => void
  onFilter: (filter: SavedFilter) => void
  onCreateFolder: () => void
  /** What you can do with the folder you're in. */
  onFolderOptions: () => void
}

/** Folders as words along the top, then "Unlocked" and "Locked", then + for a new folder, or dots while inside one. */
export default function SavedFolderBar({
  folders,
  selectedFolderId,
  filter,
  showLockWords,
  onSelectFolder,
  onFilter,
  onCreateFolder,
  onFolderOptions,
}: Props) {
  const words = [
    { key: 'all', label: 'All', on: !selectedFolderId && filter === 'all', pick: () => { onSelectFolder(null); onFilter('all') } },
    ...folders.map((folder) => ({
      key: folder.id,
      label: folder.name,
      on: selectedFolderId === folder.id,
      pick: () => { onFilter('all'); onSelectFolder(folder.id) },
    })),
    ...(showLockWords
      ? (['unlocked', 'locked'] as const).map((kind) => ({
        key: kind,
        label: kind === 'unlocked' ? 'Unlocked' : 'Locked',
        on: !selectedFolderId && filter === kind,
        pick: () => { onSelectFolder(null); onFilter(kind) },
      }))
      : []),
  ]
  const current = words.find((word) => word.on)?.key

  // Keep the chosen word in view when the row is longer than the screen.
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const word = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (word && row.current) row.current.scrollTo({ left: word.offsetLeft - 80, behavior: 'smooth' })
  }, [current])

  return (
    <div className="sticky top-0 z-20 flex items-center bg-background pt-2 pr-3 before:absolute before:inset-x-0 before:bottom-full before:h-[env(safe-area-inset-top)] before:bg-background before:content-['']">
      <div ref={row} className="relative flex min-w-0 flex-1 gap-6 overflow-x-auto pl-6 pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] [scrollbar-width:none]">
        {words.map((word) => (
          <button
            key={word.key}
            type="button"
            aria-pressed={word.on}
            onClick={word.pick}
            className={`h-11 shrink-0 whitespace-nowrap border-b font-serif text-xl font-light outline-none transition-colors ${word.on ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground'}`}
          >
            {word.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={selectedFolderId ? onFolderOptions : onCreateFolder}
        aria-label={selectedFolderId ? 'Folder options' : 'New folder'}
        className="flex size-11 shrink-0 items-center justify-center text-foreground"
      >
        {selectedFolderId ? <MoreHorizontal size={21} strokeWidth={1.5} /> : <Plus size={21} strokeWidth={1.5} />}
      </button>
    </div>
  )
}
