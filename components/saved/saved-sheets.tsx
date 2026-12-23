'use client'

import { FormEvent, useState } from 'react'
import { Plus } from 'lucide-react'
import BottomSheet from '@/components/bottom-sheet'
import type {
  SaveFolder,
  SavedItem,
} from '@/lib/saved/saved-types'

const SHEET_WORD = 'flex h-14 w-full items-center justify-center font-serif text-2xl font-light text-foreground'

/** Pin, move or remove, in plain words. Inside a folder, removing only takes it out of that folder. */
export function ActionsSheet({
  item,
  folder,
  onClose,
  onTogglePin,
  onMove,
  onRemove,
  onTakeOut,
}: {
  item: SavedItem | null
  folder: SaveFolder | null
  onClose: () => void
  onTogglePin: (item: SavedItem) => void
  onMove: (item: SavedItem) => void
  onRemove: (item: SavedItem) => void
  onTakeOut: (item: SavedItem) => void
}) {
  return (
    <BottomSheet open={Boolean(item)} onClose={onClose} minHeightVh={0}>
      {item && (
        <div className="pb-3 text-center">
          <p className="mb-2 text-[15px] font-light text-muted-foreground">{item.recipe.title}</p>
          <button type="button" onClick={() => onTogglePin(item)} className={SHEET_WORD}>{item.pinned ? 'Unpin' : 'Pin'}</button>
          <button type="button" onClick={() => onMove(item)} className={SHEET_WORD}>{folder ? 'Move' : 'Move to a folder'}</button>
          <button type="button" onClick={() => (folder ? onTakeOut(item) : onRemove(item))} className={SHEET_WORD}>{folder ? 'Take out' : 'Remove'}</button>
        </div>
      )}
    </BottomSheet>
  )
}

/** What you can do with a whole folder. */
export function FolderSheet({ folder, open, onClose, onCreate, onDelete }: { folder: SaveFolder | null; open: boolean; onClose: () => void; onCreate: () => void; onDelete: () => void }) {
  return (
    <BottomSheet open={open} onClose={onClose} minHeightVh={0}>
      <div className="pb-3 text-center">
        <p className="mb-2 text-[15px] font-light text-muted-foreground">{folder?.name}</p>
        <button type="button" onClick={onCreate} className={SHEET_WORD}>New folder</button>
        <button type="button" onClick={onDelete} className={SHEET_WORD}>Delete this folder</button>
      </div>
    </BottomSheet>
  )
}

type UnsaveSheetProps = {
  item: SavedItem | null
  busy: boolean
  onClose: () => void
  onConfirm: () => void
}

export function UnsaveRecipeSheet({
  item,
  busy,
  onClose,
  onConfirm,
}: UnsaveSheetProps) {
  return (
    <BottomSheet
      open={Boolean(item)}
      onClose={onClose}
      minHeightVh={0}
    >
      <div className="flex flex-col gap-5 pb-2 pt-2">
        <div className="flex flex-col items-center gap-3 text-center">
          <div>
            <p className="font-serif text-2xl font-light text-foreground">
              Remove it?
            </p>

            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              <em className="not-italic text-foreground">
                {item?.recipe.title ?? 'This recipe'}
              </em>{' '}
              leaves your saved dishes and every
              folder. You can save it again later.
            </p>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="flex h-12 flex-1 items-center justify-center rounded-full border border-border text-[15px] text-foreground disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="flex h-12 flex-1 items-center justify-center rounded-full bg-foreground text-[15px] text-background disabled:opacity-50"
          >
            {busy ? 'Removing…' : 'Remove'}
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}

type DeleteFolderSheetProps = {
  folder: SaveFolder | null
  open: boolean
  busy: boolean
  onClose: () => void
  onConfirm: () => void
}

export function DeleteFolderSheet({
  folder,
  open,
  busy,
  onClose,
  onConfirm,
}: DeleteFolderSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      minHeightVh={0}
    >
      <div className="flex flex-col gap-5 pb-2 pt-2">
        <div className="flex flex-col items-center gap-3 text-center">
          <div>
            <p className="font-serif text-2xl font-light text-foreground">
              Delete this folder?
            </p>

            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              <em className="not-italic text-foreground">
                {folder?.name ?? 'This folder'}
              </em>{' '}
              will be deleted. The recipes will remain
              saved, just removed from this folder.
            </p>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="flex h-12 flex-1 items-center justify-center rounded-full border border-border text-[15px] text-foreground disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="flex h-12 flex-1 items-center justify-center rounded-full bg-foreground text-[15px] text-background disabled:opacity-50"
          >
            {busy ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}

type OrganizeSheetProps = {
  item: SavedItem | null
  folders: SaveFolder[]
  selectedFolderIds: string[]
  busy: boolean
  onClose: () => void
  onToggleFolder: (folderId: string) => void
  onCreateFolder: () => void
  onSave: () => void
}

export function OrganizeRecipeSheet({
  item,
  folders,
  selectedFolderIds,
  busy,
  onClose,
  onToggleFolder,
  onCreateFolder,
  onSave,
}: OrganizeSheetProps) {
  return (
    <BottomSheet
      open={Boolean(item)}
      onClose={onClose}
      title="Which folders?"
      minHeightVh={0}
    >
      <div className="px-2 pb-2 pt-3">
        <p className="text-center text-[15px] font-light text-muted-foreground">{item?.recipe.title}</p>

        {/* Same underlined words as the filters */}
        <div className="mt-5 flex flex-wrap gap-x-6">
          {folders.map((folder) => {
            const selected = selectedFolderIds.includes(folder.id)
            return (
              <button
                key={folder.id}
                type="button"
                disabled={busy}
                aria-pressed={selected}
                onClick={() => onToggleFolder(folder.id)}
                className="flex h-12 max-w-full items-center font-serif text-2xl font-light disabled:opacity-60"
              >
                <span className={`truncate underline decoration-1 underline-offset-[6px] transition-colors duration-200 [text-decoration-skip-ink:none] ${selected ? 'text-foreground decoration-foreground' : 'text-muted-foreground decoration-transparent'}`}>
                  {folder.name}
                </span>
              </button>
            )
          })}
          <button type="button" disabled={busy} onClick={onCreateFolder} className="flex h-12 items-center gap-2 text-[15px] text-foreground">
            <Plus size={18} strokeWidth={1.5} />
            New folder
          </button>
        </div>

        {folders.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={onSave}
            className="mt-6 flex h-13 w-full items-center justify-center rounded-full bg-foreground text-[15px] text-background disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Done'}
          </button>
        )}
      </div>
    </BottomSheet>
  )
}

type CreateFolderSheetProps = {
  open: boolean
  addingRecipe: boolean
  busy: boolean
  onClose: () => void
  onSubmit: (name: string) => Promise<void>
}

export function CreateFolderSheet({
  open,
  addingRecipe,
  busy,
  onClose,
  onSubmit,
}: CreateFolderSheetProps) {
  const [name, setName] = useState('')

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()
    await onSubmit(name)
    setName('')
  }

  function handleClose() {
    if (busy) return
    setName('')
    onClose()
  }

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      minHeightVh={0}
    >
      <form onSubmit={handleSubmit} className="px-2 pb-2">
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Name your folder"
          aria-label="Folder name"
          maxLength={40}
          autoFocus
          disabled={busy}
          className="w-full border-b border-border bg-transparent pb-3 pt-2 font-serif text-[1.75rem] font-light tracking-tight text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-foreground disabled:opacity-60"
        />
        <div className="flex justify-end pt-1">
          <button type="submit" disabled={busy || !name.trim()} className="h-12 text-[15px] text-foreground transition-opacity disabled:opacity-40">
            {busy ? 'Making it…' : 'Make it →'}
          </button>
        </div>
      </form>
    </BottomSheet>
  )
}
