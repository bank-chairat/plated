'use client'

import { useCallback, useState } from 'react'
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { CheckCircle2 } from 'lucide-react'
import { startUpdatePaymentMethodSession, finalizeUpdatedPaymentMethod } from '@/app/actions/stripe'

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!)

type Props = {
  /** Called once the new card has actually been saved as the
   * subscription's payment method (not just collected) — the caller
   * should use this to refresh subscription details and navigate away. */
  onUpdated: () => void
}

export default function UpdatePaymentMethod({ onUpdated }: Props) {
  const [complete, setComplete] = useState(false)
  const [finalizing, setFinalizing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Stripe's embedded checkout only gives us the client_secret, not the
  // session id directly — the session id is recoverable from it
  // (`cs_..._secret_...`), and we need it to finalize server-side.
  const [checkoutSessionId, setCheckoutSessionId] = useState<string | null>(null)

  const fetchClientSecret = useCallback(async () => {
    const secret = await startUpdatePaymentMethodSession()
    setCheckoutSessionId(secret.split('_secret_')[0])
    return secret
  }, [])

  const handleComplete = useCallback(async () => {
    setComplete(true)
    if (!checkoutSessionId) {
      setError('Something went wrong — please try again.')
      return
    }
    setFinalizing(true)
    try {
      await finalizeUpdatedPaymentMethod(checkoutSessionId)
      onUpdated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the new card')
    } finally {
      setFinalizing(false)
    }
  }, [checkoutSessionId, onUpdated])

  if (complete) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        {finalizing ? (
          <p className="text-sm text-muted-foreground">Saving your new card...</p>
        ) : error ? (
          <p className="text-sm text-destructive max-w-[28ch]">{error}</p>
        ) : (
          <>
            <CheckCircle2 size={40} className="text-primary" />
            <p className="text-sm text-foreground">Payment method updated.</p>
          </>
        )}
      </div>
    )
  }

  return (
    <EmbeddedCheckoutProvider
      stripe={stripePromise}
      options={{
        fetchClientSecret,
        onComplete: handleComplete,
      }}
    >
      <EmbeddedCheckout />
    </EmbeddedCheckoutProvider>
  )
}
