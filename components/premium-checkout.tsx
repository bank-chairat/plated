'use client'

import { useCallback, useState } from 'react'
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { CheckCircle2 } from 'lucide-react'
import { startCheckoutSession } from '@/app/actions/stripe'
import { Button } from '@/components/ui/button'

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!)

export default function PremiumCheckout() {
  const [complete, setComplete] = useState(false)

  const fetchClientSecret = useCallback(
    () => startCheckoutSession('premium-monthly'),
    [],
  )

  if (complete) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
        <CheckCircle2 size={48} className="text-primary" />
        <h2 className="text-xl font-bold text-foreground">You&apos;re now Premium!</h2>
        <p className="text-sm text-muted-foreground max-w-[28ch]">
          Enjoy 50 recipe unlocks and 150 saves every day.
        </p>
        <Button render={<a href="/discover" />}>
          Start exploring
        </Button>
      </div>
    )
  }

  return (
    <EmbeddedCheckoutProvider
      stripe={stripePromise}
      options={{
        fetchClientSecret,
        onComplete: () => setComplete(true),
      }}
    >
      <EmbeddedCheckout />
    </EmbeddedCheckoutProvider>
  )
}
