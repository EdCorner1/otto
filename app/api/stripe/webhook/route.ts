import { NextRequest, NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import type Stripe from 'stripe'
import { db, user as userTable, brands, creators, type SubscriptionStatus } from '@/db'
import { getPlanIdForPriceId, getStripe, isPlanId, isStripeConfigured } from '@/lib/stripe'

export const runtime = 'nodejs'

function normalizeSubscriptionStatus(status: string | null | undefined): SubscriptionStatus {
  switch (status) {
    case 'trialing':
    case 'active':
    case 'past_due':
    case 'canceled':
    case 'incomplete':
    case 'unpaid':
      return status
    default:
      return 'free'
  }
}

async function syncSubscriptionToDb(params: {
  userId?: string | null
  customerId?: string | null
  status: SubscriptionStatus
  plan: string
  periodEnd: Date | null
}) {
  let targetUserId = params.userId || null

  if (!targetUserId && params.customerId) {
    const [found] = await db
      .select({ id: userTable.id })
      .from(userTable)
      .where(eq(userTable.stripeCustomerId, params.customerId))
      .limit(1)
    targetUserId = found?.id || null
  }

  if (!targetUserId) return

  const updateFields = {
    ...(params.customerId ? { stripeCustomerId: params.customerId } : {}),
    subscriptionStatus: params.status,
    subscriptionPlan: params.plan,
    subscriptionPeriodEnd: params.periodEnd,
    updatedAt: new Date(),
  }

  await Promise.all([
    db.update(userTable).set(updateFields).where(eq(userTable.id, targetUserId)),
    db.update(brands).set(updateFields).where(eq(brands.userId, targetUserId)),
    db.update(creators).set(updateFields).where(eq(creators.userId, targetUserId)),
  ])
}

function extractPeriodEnd(subscription: Stripe.Subscription): Date | null {
  const itemEnd = subscription.items?.data?.[0]?.current_period_end
  const legacyEnd = (subscription as unknown as { current_period_end?: number }).current_period_end
  const epoch = typeof itemEnd === 'number' ? itemEnd : typeof legacyEnd === 'number' ? legacyEnd : null
  return epoch ? new Date(epoch * 1000) : null
}

function extractPlanId(subscription: Stripe.Subscription): string {
  const metaPlan = subscription.metadata?.planId
  if (metaPlan && isPlanId(metaPlan)) return metaPlan

  const priceId = subscription.items?.data?.[0]?.price?.id
  const mapped = getPlanIdForPriceId(priceId)
  if (mapped) return mapped

  return 'pro'
}

export async function POST(request: NextRequest) {
  try {
    if (!isStripeConfigured()) {
      return NextResponse.json({ error: 'Stripe is not configured.' }, { status: 503 })
    }

    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim()
    if (!webhookSecret) {
      return NextResponse.json({ error: 'STRIPE_WEBHOOK_SECRET is not configured.' }, { status: 503 })
    }

    const signature = request.headers.get('stripe-signature')
    if (!signature) {
      return NextResponse.json({ error: 'Missing stripe-signature header.' }, { status: 400 })
    }

    const rawBody = await request.text()
    const stripe = getStripe()

    let event: Stripe.Event
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid webhook signature.'
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id || null
        const userId = session.metadata?.userId || null
        const planId = session.metadata?.planId && isPlanId(session.metadata.planId) ? session.metadata.planId : 'pro'

        if (session.subscription) {
          const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription.id
          const sub = await stripe.subscriptions.retrieve(subId)
          await syncSubscriptionToDb({
            userId: sub.metadata?.userId || userId,
            customerId,
            status: normalizeSubscriptionStatus(sub.status),
            plan: extractPlanId(sub),
            periodEnd: extractPeriodEnd(sub),
          })
        } else {
          await syncSubscriptionToDb({
            userId,
            customerId,
            status: 'active',
            plan: planId,
            periodEnd: null,
          })
        }
        break
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription
        const customerId =
          typeof subscription.customer === 'string' ? subscription.customer : subscription.customer?.id || null
        await syncSubscriptionToDb({
          userId: subscription.metadata?.userId || null,
          customerId,
          status: normalizeSubscriptionStatus(subscription.status),
          plan: extractPlanId(subscription),
          periodEnd: extractPeriodEnd(subscription),
        })
        break
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription
        const customerId =
          typeof subscription.customer === 'string' ? subscription.customer : subscription.customer?.id || null
        await syncSubscriptionToDb({
          userId: subscription.metadata?.userId || null,
          customerId,
          status: 'canceled',
          plan: 'free',
          periodEnd: extractPeriodEnd(subscription),
        })
        break
      }

      default:
        break
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Webhook handler failed.'
    console.error('Stripe webhook error:', error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
