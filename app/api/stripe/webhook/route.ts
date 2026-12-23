import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { createAdminClient } from '@/lib/supabase/admin'
import type Stripe from 'stripe'

export async function POST(req: NextRequest) {
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')

  if (!sig) {
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch (err: any) {
    console.error('[stripe webhook] signature verification failed:', err.message)
    return NextResponse.json({ error: `Webhook Error: ${err.message}` }, { status: 400 })
  }

  // Webhooks arrive with no user session — this must use the service-role
  // client to actually be able to write to another user's profile row
  // (and to get past the guard trigger on sensitive profile columns).
  const supabase = createAdminClient()

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session
      if (session.mode === 'subscription' && session.customer) {
        const customerId = typeof session.customer === 'string' ? session.customer : session.customer.id
        const subscriptionId =
          typeof session.subscription === 'string' ? session.subscription : session.subscription?.id ?? null

        const { error } = await supabase
          .from('profiles')
          .update({ is_premium: true, stripe_subscription_id: subscriptionId, cancel_at: null })
          .eq('stripe_customer_id', customerId)

        if (error) console.error('[stripe webhook] failed to set is_premium=true:', error)
      }
    }

    if (event.type === 'customer.subscription.updated') {
      const subscription = event.data.object as Stripe.Subscription
      const customerId =
        typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id

      // A Stripe customer can end up with more than one subscription (e.g.
      // a duplicate created by re-subscribing while already active). Only
      // let events from the subscription actually recorded on the profile
      // affect that profile — otherwise a stale/duplicate subscription's
      // events can silently overwrite state written by the real one.
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('stripe_subscription_id')
        .eq('stripe_customer_id', customerId)
        .single()

      if (existingProfile && existingProfile.stripe_subscription_id !== subscription.id) {
        console.warn(
          `[stripe webhook] ignoring subscription.updated for ${subscription.id} — profile is tracking ${existingProfile.stripe_subscription_id}`,
        )
      } else {
        // Only 'active' and 'trialing' should count as premium — everything
        // else (past_due, unpaid, incomplete_expired, canceled...) should not,
        // otherwise a failed renewal payment leaves someone premium for days
        // while Stripe retries the charge.
        const isActive = subscription.status === 'active' || subscription.status === 'trialing'
        // cancel_at is set when someone cancels but keeps access through the
        // end of their current billing period — surfaced in the UI as
        // "Active until <date>" instead of a bare "Active".
        const cancelAt = subscription.cancel_at ? new Date(subscription.cancel_at * 1000).toISOString() : null

        const { error } = await supabase
          .from('profiles')
          .update({ is_premium: isActive, cancel_at: cancelAt })
          .eq('stripe_customer_id', customerId)

        if (error) console.error('[stripe webhook] failed to sync subscription status:', error)
      }
    }

    if (event.type === 'customer.subscription.deleted' || event.type === 'customer.subscription.paused') {
      const subscription = event.data.object as Stripe.Subscription
      const customerId =
        typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id

      const { error } = await supabase
        .from('profiles')
        .update({ is_premium: false, cancel_at: null })
        .eq('stripe_customer_id', customerId)

      if (error) console.error('[stripe webhook] failed to set is_premium=false:', error)
    }
  } catch (err) {
    console.error('[stripe webhook] unexpected error handling event:', err)
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
