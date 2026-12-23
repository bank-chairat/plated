'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import PremiumCheckout from '@/components/premium-checkout'
import UpdatePaymentMethod from '@/components/update-payment-method'
import { NextStep, Problem, SettingsPage } from '@/components/settings/settings-parts'
import Ceramic from '@/components/ceramic'
import { FACTS } from '@/components/recipe-parts'
import { getSubscriptionDetails, cancelSubscription, resumeSubscription, type SubscriptionDetails } from '@/app/actions/stripe'
import { DAILY_LIMITS } from '@/lib/tokens'

type View = 'plan' | 'upgrade' | 'update-payment' | 'cancel-confirm'

const day = (date: Date) => new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric' }).format(date)

// The numbers come from DAILY_LIMITS, so this can't drift from what's enforced.
const FREE = [`${DAILY_LIMITS.save.free} saves a day`, `${DAILY_LIMITS.unlock.free} unlocks a day`]
const BLACK = [`${DAILY_LIMITS.save.premium} saves a day`, `${DAILY_LIMITS.unlock.premium} unlocks a day`, 'Undo your last swipe']

export default function SettingsPlan({ isPremium, cancelAt, onBack }: { isPremium: boolean; cancelAt?: string | null; onBack: () => void }) {
  const [view, setView] = useState<View>('plan')
  const [details, setDetails] = useState<SubscriptionDetails | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  async function loadDetails() {
    setActionError(null)
    // Only blank to a loading state the first time — if we already have
    // details from earlier in this sheet session, keep showing them
    // while refreshing quietly instead of flashing "Loading..." again.
    if (!details) setDetailsLoading(true)
    try {
      const data = await getSubscriptionDetails()
      setDetails(data)
    } catch {
      setActionError('Could not load subscription details.')
    } finally {
      setDetailsLoading(false)
    }
  }

  useEffect(() => {
    // Payment method / renewal info now lives directly on the plan page
    // rather than behind a separate "Manage subscription" screen, so it
    // needs to load as soon as the sheet opens for a Premium account
    // instead of waiting for a tap that no longer exists.
    if (isPremium) loadDetails()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPremium])

  async function handleCancel() {
    setActionLoading(true)
    setActionError(null)
    try {
      await cancelSubscription()
      // Refresh details after cancel
      const data = await getSubscriptionDetails()
      setDetails(data)
      setView('plan')
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleResume() {
    setActionLoading(true)
    setActionError(null)
    try {
      await resumeSubscription()
      const data = await getSubscriptionDetails()
      setDetails(data)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setActionLoading(false)
    }
  }

  const toPlan = () => setView('plan')

  // Paid: back to the plan, which now says so.
  useEffect(() => { if (isPremium) setView('plan') }, [isPremium])

  if (view === 'upgrade') {
    return (
      <SettingsPage title="Plated Black" onBack={toPlan}>
        <PremiumCheckout />
      </SettingsPage>
    )
  }

  if (view === 'update-payment') {
    return (
      <SettingsPage title="Change card" onBack={toPlan}>
        <UpdatePaymentMethod onUpdated={() => { toPlan(); loadDetails() }} />
      </SettingsPage>
    )
  }

  if (view === 'cancel-confirm') {
    return (
      <SettingsPage title="Cancel Plated Black?" onBack={toPlan}>
        <p className={`leading-relaxed ${FACTS}`}>
          You keep it until {details?.currentPeriodEnd ? day(new Date(details.currentPeriodEnd * 1000)) : 'the end of this month'}, then go back to the free plan.
        </p>
        <Problem>{actionError}</Problem>
        <NextStep onClick={handleCancel} disabled={actionLoading}>{actionLoading ? 'Canceling' : 'Cancel it'}</NextStep>
      </SettingsPage>
    )
  }

  return (
    <SettingsPage title="Your plan" onBack={onBack}>
      <div className="-mx-6 overflow-x-clip [container-type:inline-size]">
        <section className="flex items-center gap-[7cqw]">
          <Ceramic className="-ml-[15cqw] size-[52cqw] shrink-0" />
          <div className="min-w-0 pr-6">
            <h2 className="font-serif text-[1.75rem] font-light leading-tight tracking-tight text-foreground">Plated</h2>
            <ul className="mt-1.5 text-[15px] font-light leading-[1.65] text-foreground">
              {FREE.map((line) => <li key={line}>{line}</li>)}
            </ul>
            <p className={`mt-1 ${FACTS}`}>{isPremium ? 'Free' : 'Free, yours now'}</p>
          </div>
        </section>

        <motion.section initial={{ x: 60, rotate: 8, opacity: 0 }} animate={{ x: 0, rotate: 0, opacity: 1 }} transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }} className="-mt-[3cqw]">
          <Ceramic black className="mx-auto flex aspect-square w-[93cqw] max-w-[26rem] flex-col items-center justify-center text-center text-white">
            <h2 className="font-serif text-[2.125rem] font-light leading-tight tracking-tight">Plated Black</h2>
            <ul className="mt-2 text-[15px] font-light leading-[1.65] text-white/75">
              {BLACK.map((line) => <li key={line}>{line}</li>)}
            </ul>
            <p className="mt-3 text-[15px] font-light">
              {!isPremium ? '$9.99 a month' : cancelAt ? `Yours until ${day(new Date(cancelAt))}` : 'Yours now'}
            </p>
          </Ceramic>
        </motion.section>
      </div>

      {!isPremium && <NextStep onClick={() => setView('upgrade')}>Get Plated Black</NextStep>}

      {isPremium && !detailsLoading && details && (
        <>
          {details.paymentMethod && (
            <button type="button" onClick={() => setView('update-payment')} className="flex h-12 w-full items-center justify-between text-[15px] font-light text-foreground">
              <span className="capitalize">{details.paymentMethod.brand} ending {details.paymentMethod.last4}</span>
              <span className="text-muted-foreground">change</span>
            </button>
          )}
          {details.cancelAtPeriodEnd
            ? <NextStep onClick={handleResume} disabled={actionLoading}>Keep Plated Black</NextStep>
            : <button type="button" onClick={() => setView('cancel-confirm')} className="mt-4 h-12 self-start text-[15px] font-light text-muted-foreground">Cancel Plated Black</button>}
        </>
      )}
      {isPremium && <Problem>{actionError}</Problem>}
    </SettingsPage>
  )
}
