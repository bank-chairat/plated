'use client'

import { useEffect, useState } from 'react'
import { NextStep, Problem, SettingsLink, SettingsPage } from '@/components/settings/settings-parts'
import { FACTS } from '@/components/recipe-parts'
import { createClient } from '@/lib/supabase/client'

// Supabase itself rate-limits repeat resetPasswordForEmail calls for the
// same address, so this shows that as a countdown.
const RESEND_COOLDOWN_SECONDS = 60

export default function SettingsAccount({ email, onEditProfile, onBack }: { email?: string | null; onEditProfile: () => void; onBack: () => void }) {
  const [view, setView] = useState<'main' | 'password'>('main')
  const [resetLoading, setResetLoading] = useState(false)
  // Drives the success copy ("Reset email sent") — only ever set on an
  // actual successful send, never on error, so it can't say "sent!" for
  // an attempt that failed.
  const [resetSentAt, setResetSentAt] = useState<number | null>(null)
  // Drives the button's disabled/countdown state — set on success *and*
  // on a rate-limit rejection (since that means Supabase is already
  // enforcing its own cooldown right now, whether or not this particular
  // attempt went through), kept separate so a rate-limited retry doesn't
  // also flip the copy above to a false "sent" state.
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null)
  const [resetError, setResetError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  // Ticks once a second only while there's an active cooldown to display,
  // so the "try again in Xs" count actually counts down live.
  useEffect(() => {
    if (cooldownUntil === null) return
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [cooldownUntil])

  const cooldownRemaining =
    cooldownUntil === null ? 0 : Math.max(0, Math.ceil((cooldownUntil - now) / 1000))
  const inCooldown = cooldownRemaining > 0

  async function handlePasswordReset() {
    if (!email || resetLoading || inCooldown) return

    setResetLoading(true)
    setResetError(null)

    const supabase = createClient()

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/update-password`,
    })

    if (error) {
      // Raw provider error strings (e.g. Supabase's literal "email rate
      // limit exceeded") shouldn't reach the user — they're implementation
      // detail, not something actionable for them. Everything collapses
      // to one calm, generic message instead.
      setResetError('Something went wrong. Please try again in a few minutes.')
      // A rate-limit rejection means Supabase is already enforcing its own
      // cooldown server-side — start ours too so the button reflects that,
      // without claiming this particular attempt succeeded.
      if (error.message.toLowerCase().includes('rate limit')) {
        setCooldownUntil(Date.now() + RESEND_COOLDOWN_SECONDS * 1000)
      }
      setResetLoading(false)
      return
    }

    setResetSentAt(Date.now())
    setCooldownUntil(Date.now() + RESEND_COOLDOWN_SECONDS * 1000)
    setResetLoading(false)
  }

  if (view === 'password') {
    return (
      <SettingsPage title={resetSentAt === null ? 'Change password' : 'Check your email'} onBack={() => setView('main')}>
        <p className={`leading-relaxed ${FACTS}`}>
          {resetSentAt === null ? `We’ll send a link to ${email} so you can set a new one.` : `The link is on its way to ${email}.`}
        </p>
        <Problem>{resetError}</Problem>
        <NextStep onClick={handlePasswordReset} disabled={resetLoading || inCooldown}>
          {resetLoading ? 'Sending' : inCooldown ? `Send again in ${cooldownRemaining}s` : resetSentAt === null ? 'Send the link' : 'Send it again'}
        </NextStep>
      </SettingsPage>
    )
  }

  return (
    <SettingsPage title="Account" onBack={onBack}>
      <p className={FACTS}>You sign in with</p>
      <p className="mb-6 mt-0.5 break-words text-[17px] font-light text-foreground">{email ?? 'No email yet'}</p>
      <SettingsLink title="Change password" onClick={() => setView('password')} />
      <SettingsLink title="Edit profile" now="Name, picture and bio" onClick={onEditProfile} />
    </SettingsPage>
  )
}
