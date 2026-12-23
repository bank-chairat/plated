'use server'

import { redirect } from 'next/navigation'
import { stripe } from '@/lib/stripe'
import { getProduct } from '@/lib/products'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

// Start an embedded Stripe Checkout session for a recurring subscription.
export async function startCheckoutSession(productId: string): Promise<string> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const product = getProduct(productId)
  if (!product) throw new Error(`Product "${productId}" not found`)

  // Look up or create a Stripe customer tied to this user.
  const { data: profile } = await supabase
    .from('profiles')
    .select('stripe_customer_id, is_premium, name')
    .eq('id', user.id)
    .single()

  // Guard against creating a second subscription for someone who already
  // has one active — the UI already hides the checkout form in this case,
  // but this stops it server-side too (e.g. a stale page, or is_premium
  // briefly out of sync with Stripe during a webhook hiccup).
  if (profile?.is_premium) {
    throw new Error('You already have an active Plated Premium subscription.')
  }

  let customerId = profile?.stripe_customer_id ?? null

  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      name: profile?.name ?? undefined,
      metadata: { supabase_user_id: user.id },
    })
    customerId = customer.id

    // stripe_customer_id is a protected column (see the guard trigger in
    // 009-premium-stripe.sql) — a regular session-based write here would
    // get silently reverted, so this goes through the admin client instead.
    const admin = createAdminClient()
    const { error } = await admin
      .from('profiles')
      .update({ stripe_customer_id: customerId })
      .eq('id', user.id)

    if (error) {
      console.error('Failed to save stripe_customer_id:', error)
      throw new Error('Could not start checkout — please try again.')
    }
  }

  const session = await stripe.checkout.sessions.create({
    ui_mode: 'embedded_page',
    redirect_on_completion: 'never',
    customer: customerId,
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: {
            name: product.name,
            description: product.description,
          },
          unit_amount: product.priceInCents,
          recurring: { interval: 'month' },
        },
        quantity: 1,
      },
    ],
    mode: 'subscription',
  })

  if (!session.client_secret) throw new Error('No client_secret returned from Stripe')
  return session.client_secret
}

// Open the Stripe Customer Portal so users can manage / cancel their subscription.
export async function openCustomerPortal(): Promise<string> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', user.id)
    .single()

  if (!profile?.stripe_customer_id) {
    throw new Error('No Stripe customer found for this user')
  }

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: profile.stripe_customer_id,
    return_url: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'}/profile/${user.id}`,
  })

  return portalSession.url
}

// Start an embedded Stripe Checkout session in "setup" mode — this
// collects a new card the same way startCheckoutSession does, but
// without charging anything, so it can be used to swap the payment
// method on an existing subscription entirely in-app (no redirect to
// Stripe's hosted portal).
export async function startUpdatePaymentMethodSession(): Promise<string> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', user.id)
    .single()

  if (!profile?.stripe_customer_id) {
    throw new Error('No Stripe customer found for this user')
  }

  const session = await stripe.checkout.sessions.create({
    ui_mode: 'embedded_page',
    redirect_on_completion: 'never',
    customer: profile.stripe_customer_id,
    mode: 'setup',
    payment_method_types: ['card'],
  })

  if (!session.client_secret) throw new Error('No client_secret returned from Stripe')
  return session.client_secret
}

// Once the embedded setup session above completes client-side, apply
// the newly-collected card as the default payment method — both on the
// customer generally and on their active subscription specifically,
// since getSubscriptionDetails reads the card from the subscription's
// own default_payment_method, not just the customer's.
export async function finalizeUpdatedPaymentMethod(checkoutSessionId: string): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', user.id)
    .single()

  if (!profile?.stripe_customer_id) {
    throw new Error('No Stripe customer found for this user')
  }

  const session = await stripe.checkout.sessions.retrieve(checkoutSessionId, {
    expand: ['setup_intent'],
  })

  // Guard against finalizing a session that isn't this user's, or one
  // that didn't actually complete (e.g. a stale or forged session id
  // passed in from the client).
  if (session.customer !== profile.stripe_customer_id) {
    throw new Error('This checkout session does not belong to your account.')
  }
  if (session.status !== 'complete') {
    throw new Error('That payment method update did not complete.')
  }

  const setupIntent = session.setup_intent
  const paymentMethodId =
    typeof setupIntent === 'object' && setupIntent
      ? typeof setupIntent.payment_method === 'string'
        ? setupIntent.payment_method
        : (setupIntent.payment_method?.id ?? null)
      : null

  if (!paymentMethodId) throw new Error('No payment method was collected.')

  await stripe.customers.update(profile.stripe_customer_id, {
    invoice_settings: { default_payment_method: paymentMethodId },
  })

  const subscriptions = await stripe.subscriptions.list({
    customer: profile.stripe_customer_id,
    status: 'active',
    limit: 1,
  })
  const sub = subscriptions.data[0]
  if (sub) {
    await stripe.subscriptions.update(sub.id, { default_payment_method: paymentMethodId })
  }
}

export type SubscriptionDetails = {
  subscriptionId: string
  status: string
  currentPeriodEnd: number | null
  cancelAtPeriodEnd: boolean
  cancelAt: number | null
  plan: string
  amount: number
  currency: string
  interval: string
  paymentMethod: {
    brand: string
    last4: string
    expMonth: number
    expYear: number
  } | null
}

// Fetch the current user's active subscription details from Stripe.
export async function getSubscriptionDetails(): Promise<SubscriptionDetails | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', user.id)
    .single()

  if (!profile?.stripe_customer_id) return null

  const subscriptions = await stripe.subscriptions.list({
    customer: profile.stripe_customer_id,
    status: 'active',
    limit: 1,
    expand: ['data.default_payment_method'],
  })

  const sub = subscriptions.data[0]
  if (!sub) return null

  const item = sub.items.data[0]
  const price = item?.price
  const pm = sub.default_payment_method

  return {
    subscriptionId: sub.id,
    status: sub.status,
    // current_period_end now lives on the subscription item, not the
    // subscription itself, as of newer Stripe API versions.
    currentPeriodEnd: item?.current_period_end ?? null,
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    cancelAt: sub.cancel_at ?? null,
    plan: price?.nickname ?? 'Plated Premium',
    amount: price?.unit_amount ?? 999,
    currency: price?.currency ?? 'usd',
    interval: price?.recurring?.interval ?? 'month',
    paymentMethod:
      pm && typeof pm === 'object' && pm.type === 'card' && pm.card
        ? {
          brand: pm.card.brand,
          last4: pm.card.last4,
          expMonth: pm.card.exp_month,
          expYear: pm.card.exp_year,
        }
        : null,
  }
}

// Cancel the current user's subscription at period end.
export async function cancelSubscription(): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', user.id)
    .single()

  if (!profile?.stripe_customer_id) {
    throw new Error('No Stripe customer found for this user')
  }

  const subscriptions = await stripe.subscriptions.list({
    customer: profile.stripe_customer_id,
    status: 'active',
    limit: 1,
  })

  const sub = subscriptions.data[0]
  if (!sub) throw new Error('No active subscription found')

  await stripe.subscriptions.update(sub.id, {
    cancel_at_period_end: true,
  })
}

// Undo a pending cancellation so the subscription renews normally.
export async function resumeSubscription(): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', user.id)
    .single()

  if (!profile?.stripe_customer_id) {
    throw new Error('No Stripe customer found for this user')
  }

  const subscriptions = await stripe.subscriptions.list({
    customer: profile.stripe_customer_id,
    status: 'active',
    limit: 1,
  })

  const sub = subscriptions.data[0]
  if (!sub) throw new Error('No active subscription found')

  await stripe.subscriptions.update(sub.id, {
    cancel_at_period_end: false,
  })
}
