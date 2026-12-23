'use client'

import { Fragment } from 'react'
import { RESET_WINDOW_HOURS } from '@/lib/tokens'

type Props = {
  /** ISO timestamp of when the current cycle *started* (not when it
   * ends) — matches the shape of savesResetAt/unlocksResetAt in
   * lib/tokens.ts, whose value is set the moment the limit is first
   * hit, not the moment it resets. Pass null for 00:00:00. */
  cycleStartedAt: string | null
  /** "Now", passed in rather than computed internally so a parent tick
   * interval can drive re-renders (matches the pattern already used for
   * the limit-notice countdown in recipe-swipe-deck.tsx). */
  now: Date
}

function pad(n: number) {
  return n.toString().padStart(2, '0')
}

export default function CountdownTimer({ cycleStartedAt, now }: Props) {
  const remainingMs = cycleStartedAt
    ? Math.max(
      0,
      RESET_WINDOW_HOURS * 60 * 60 * 1000 - (now.getTime() - new Date(cycleStartedAt).getTime()),
    )
    : 0
  const totalSeconds = Math.floor(remainingMs / 1000)

  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  // Days only shown when it's actually relevant — for a 24h reset
  // window it'll always be 0, so this collapses to h/m/s automatically.
  const segments = [
    ...(days > 0 ? [{ label: 'days', value: pad(days) }] : []),
    { label: 'hours', value: pad(hours) },
    { label: 'minutes', value: pad(minutes) },
    { label: 'seconds', value: pad(seconds) },
  ]

  return (
    <div className="px-5 py-2 flex items-center justify-center gap-2.5">
      {segments.map((seg, i) => (
        <Fragment key={seg.label}>
          {i > 0 && <span className="text-2xl font-bold text-foreground/20 pb-4">:</span>}
          <div className="flex flex-col items-center gap-1 min-w-[2.5ch]">
            <span className="text-3xl font-bold text-foreground tabular-nums leading-none">
              {seg.value}
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              {seg.label}
            </span>
          </div>
        </Fragment>
      ))}
    </div>
  )
}
