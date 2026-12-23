'use client'

import BottomSheet from '@/components/bottom-sheet'
import type { DeleteTarget } from '@/lib/groceries/groceries-types'

type Props = {
  target: DeleteTarget
  onClose: () => void
  onConfirm: () => void
}

function getTitle(target: DeleteTarget) {
  if (!target) {
    return ''
  }

  if (target.type === 'recipe') {
    return 'Remove recipe?'
  }

  if (target.type === 'pantry') {
    return 'Used it up?'
  }

  return 'Remove it?'
}

function getDescription(target: DeleteTarget) {
  if (!target) {
    return null
  }

  if (target.type === 'recipe') {
    return (
      <>
        <em className="not-italic text-foreground">
          {target.item.recipe.title}
        </em>{' '}
        will be removed from your plan, and the shopping
        list will recalculate.
      </>
    )
  }

  if (target.type === 'pantry') {
    return (
      <>
        <em className="not-italic text-foreground">
          {target.item.name}
        </em>{' '}
        comes off your At home list.
      </>
    )
  }

  return (
    <>
      <em className="not-italic text-foreground">
        {target.item.name}
      </em>{' '}
      comes off your list.
    </>
  )
}

export default function DeleteConfirmationSheet({
  target,
  onClose,
  onConfirm,
}: Props) {
  return (
    <BottomSheet
      zIndexBase={100}
      open={target !== null}
      onClose={onClose}
      minHeightVh={0}
    >
      <div className="pb-2">
        <p className="mb-2 text-center font-serif text-2xl font-light text-foreground">{getTitle(target)}</p>
        <p className="text-center text-sm leading-relaxed text-muted-foreground">
          {getDescription(target)}
        </p>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 flex-1 items-center justify-center rounded-full border border-border bg-card text-sm font-light text-foreground"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-foreground text-sm font-light text-background"
          >
            Remove
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}
