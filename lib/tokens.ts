// Pure logic for the daily Save/Unlock limits. No I/O here — see
// lib/tokens-server.ts for the Supabase-aware wrapper that actually
// persists resets, and 016-daily-limits.sql for the server-enforced RPCs
// (unlock_recipe, save_recipe) that are the real source of truth — this
// client-side logic exists to compute what to *display* (remaining
// count, time until reset), not to be trusted as the actual limit
// enforcement, which happens server-side.
//
// Replaces the old trickle-refill token model (MAX_TOKENS=5, +1 every
// REFILL_INTERVAL_HOURS=4) with flat daily caps that reset 24h after
// first use of each cycle — same shape Tinder uses for its like limit,
// chosen for consistency between Save and Unlock rather than two
// different mental models in the same app.

export const RESET_WINDOW_HOURS = 24

export const DAILY_LIMITS = {
  save: { free: 15, premium: 150 },
  unlock: { free: 5, premium: 50 },
} as const

export type DailyLimitKind = keyof typeof DAILY_LIMITS

export type DailyLimitState = {
  used: number
  /** ISO timestamp of when the current cycle started (first use since
   * the last reset), or null if no cycle is in progress (nothing used
   * yet, or the last cycle already expired and was cleared). */
  resetAt: string | null
}

export type DailyLimitResult = {
  used: number
  resetAt: string | null
  remaining: number
  max: number
  /** True if this differs from the input state and should be persisted. */
  changed: boolean
}

function maxFor(kind: DailyLimitKind, isPremium: boolean): number {
  return isPremium ? DAILY_LIMITS[kind].premium : DAILY_LIMITS[kind].free
}

/**
 * Applies passive cycle expiry — if 24h have elapsed since the cycle
 * started, the count resets to 0 with no active cycle. Safe to call
 * repeatedly; a cycle that hasn't expired yet is a no-op.
 */
export function computeDailyLimit(
  state: DailyLimitState,
  kind: DailyLimitKind,
  isPremium: boolean,
  now: Date = new Date(),
): DailyLimitResult {
  const max = maxFor(kind, isPremium)

  if (state.resetAt) {
    const elapsedMs = now.getTime() - new Date(state.resetAt).getTime()
    if (elapsedMs >= RESET_WINDOW_HOURS * 60 * 60 * 1000) {
      return { used: 0, resetAt: null, remaining: max, max, changed: true }
    }
  }

  return {
    used: state.used,
    resetAt: state.resetAt,
    remaining: Math.max(0, max - state.used),
    max,
    changed: false,
  }
}

/**
 * Hours remaining until the current cycle resets, for "resets in about
 * Xh" messaging. Returns 0 if there's no active cycle (nothing used
 * yet, or already expired) — callers should only show this when
 * remaining === 0.
 */
export function hoursUntilReset(resetAt: string | null, now: Date = new Date()): number {
  if (!resetAt) return 0
  const elapsedMs = now.getTime() - new Date(resetAt).getTime()
  const remainingMs = RESET_WINDOW_HOURS * 60 * 60 * 1000 - elapsedMs
  return Math.max(0, Math.ceil(remainingMs / (60 * 60 * 1000)))
}

/**
 * Precise "HH:MM" countdown to the cycle's reset, for messaging that
 * needs an actual clock-style figure rather than a rounded "about Xh."
 */
export function formatTimeUntilReset(resetAt: string | null, now: Date = new Date()): string {
  if (!resetAt) return '00:00:00'
  const elapsedMs = now.getTime() - new Date(resetAt).getTime()
  const remainingMs = Math.max(0, RESET_WINDOW_HOURS * 60 * 60 * 1000 - elapsedMs)
  const totalSeconds = Math.floor(remainingMs / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
}
