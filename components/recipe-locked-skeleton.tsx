'use client'

import { useState } from 'react'
import { Lock, Unlock, Heart } from 'lucide-react'
import { useAppToast } from '@/components/app-toast'

// "Locked," not "loading" — blurred static content with a lock badge,
// deliberately not using animate-pulse/skeleton shimmer, since that
// visual language means "this will resolve itself in a second," which
// is the wrong message for something that's permanently hidden until
// unlocked.
//
// Row/step counts mirror the recipe's real ingredient/step count (capped
// so an unusually long recipe doesn't produce a huge block) — gives a
// roughly accurate sense of length without revealing any actual content.
//
// onSave/onUnlock are optional deliberately: passing event handlers
// across a server/client component boundary isn't possible, so the
// standalone recipe page (a server component) can keep using these with
// no props at all and just gets the plain static "Locked" badge, no tap
// interaction. Client-side consumers (the swipe deck, the quick-look
// sheet) can pass real handlers to get the full tap-to-reveal bloom —
// same visual language as the Saved page's long-press actions, just
// triggered by a simple tap here since there's only ever one thing to
// reveal, not a grid needing to distinguish tap-to-open from press-to-act.

const MAX_ROWS = 6

type LockedActionsProps = {
  /** No badge and no tap: for places with their own Unlock button in view. */
  quiet?: boolean
  onSave?: () => void
  onUnlock?: () => void
  canSave?: boolean
  canUnlock?: boolean
  /** Distinguishes "already saved" (still tappable, just shows a toast
   * instead of re-saving) from "out of daily saves" (also tappable, also
   * a toast, different message) — the Save button is never a true HTML
   * disabled element, since that would silently swallow the tap instead
   * of explaining why nothing happened. */
  alreadySaved?: boolean
}

function LockedContentBlock({
  children,
  onSave,
  onUnlock,
  canSave = true,
  canUnlock = true,
  alreadySaved = false,
  quiet = false,
}: LockedActionsProps & { children: React.ReactNode }) {
  const [active, setActive] = useState(false)
  const interactive = Boolean(onSave || onUnlock)
  const { showToast } = useAppToast()

  if (quiet) return <>{children}</>

  function handleSaveTap() {
    setActive(false)
    if (alreadySaved) {
      showToast('Already saved')
      return
    }
    if (!canSave) {
      showToast("You're out of saves for now")
      return
    }
    onSave?.()
  }

  return (
    <div className="relative">
      {active && <div className="fixed inset-0 z-40 bg-white/40" onClick={() => setActive(false)} />}

      <button
        type="button"
        onClick={() => interactive && setActive(true)}
        aria-label={interactive ? 'Locked — tap for options' : 'Locked'}
        className={`relative block w-full text-left transition-transform duration-200 ${active ? 'z-50 scale-[1.03] shadow-2xl rounded-2xl' : ''
          } ${!interactive ? 'cursor-default' : ''}`}
      >
        {children}
        {!active && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5">
              <Lock size={13} className="text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Locked</span>
            </div>
          </div>
        )}
      </button>

      {active && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setActive(false)
              onUnlock?.()
            }}
            aria-label="Unlock this recipe"
            style={{ left: '38%', top: '-20px', transform: 'translate(-50%, -50%) rotate(-8deg)' }}
            className={`absolute z-50 flex items-center justify-center size-14 rounded-full bg-white text-foreground shadow-xl animate-in fade-in zoom-in-50 duration-200 ${!canUnlock ? 'opacity-40' : ''}`}
          >
            <Unlock size={22} />
          </button>
          {/* Never a true disabled button — tapping it always does
              something (a toast if it can't actually save), just dimmed
              visually via aria-disabled + styling when it wouldn't save. */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              handleSaveTap()
            }}
            aria-disabled={alreadySaved || !canSave}
            aria-label={alreadySaved ? 'Already saved' : 'Save this recipe'}
            style={{
              left: '62%',
              top: '-6px',
              animationDelay: '60ms',
              transform: 'translate(-50%, -50%) rotate(8deg)',
            }}
            className={`absolute z-50 flex items-center justify-center size-14 rounded-full bg-white text-red-500 shadow-xl animate-in fade-in zoom-in-50 duration-200 fill-mode-backwards ${alreadySaved || !canSave ? 'opacity-70' : ''
              }`}
          >
            <Heart size={22} fill="currentColor" />
          </button>
        </>
      )}
    </div>
  )
}

const GHOST = 'h-2.5 rounded-full bg-secondary'

export function LockedIngredientsSkeleton({
  count,
  note,
  ...actions
}: {
  count: number
  /** Small note on the right of the title. */
  note?: React.ReactNode
} & LockedActionsProps) {
  const rows = Math.min(Math.max(count, 3), MAX_ROWS)
  return (
    <section>
      <div className="mb-1 flex min-h-11 items-center justify-between gap-3">
        <h2 className="font-serif text-2xl font-light tracking-tight text-foreground">Ingredients</h2>
        {note}
      </div>
      <LockedContentBlock {...actions}>
        <div aria-hidden className="flex select-none flex-col divide-y divide-border">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex h-11 items-center gap-3">
              <span className={GHOST} style={{ width: `${24 + ((i * 13) % 17)}%` }} />
              <span className={`${GHOST} ml-auto w-10`} />
            </div>
          ))}
        </div>
      </LockedContentBlock>
    </section>
  )
}

export function LockedInstructionsSkeleton({ count, note, ...actions }: { count: number; note?: React.ReactNode } & LockedActionsProps) {
  const rows = Math.min(Math.max(count, 3), MAX_ROWS)
  return (
    <section>
      <div className="mb-1 flex min-h-11 items-center justify-between gap-3">
        <h2 className="font-serif text-2xl font-light tracking-tight text-foreground">Steps</h2>
        {note}
      </div>
      <LockedContentBlock {...actions}>
        <div aria-hidden className="select-none">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex gap-4 py-2.5">
              <span className="w-5 shrink-0 font-serif text-[1.65rem] font-light leading-none text-muted-foreground">{i + 1}</span>
              <div className="flex flex-1 flex-col gap-2.5 pt-2">
                <div className={GHOST} style={{ width: `${70 + ((i * 17) % 25)}%` }} />
                {i % 2 === 0 && <div className={`${GHOST} w-1/2`} />}
              </div>
            </div>
          ))}
        </div>
      </LockedContentBlock>
    </section>
  )
}
