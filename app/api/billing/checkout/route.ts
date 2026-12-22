import { NextRequest, NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db, user as userTable, brands, creators } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import {
  BILLING_PLAN_LIST,
  BILLING_PLANS,
  getPriceIdForPlan,
  getStripe,
  isPlanId,
  isStripeConfigured,
} from '@/lib/stripe'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)

    const [dbUser] = await db
      .select({
        id: userTable.id,
        email: userTable.email,
        name: userTable.name,
        role: userTable.role,
        stripeCustomerId: userTable.stripeCustomerId,
        subscriptionStatus: userTable.subscriptionStatus,
        subscriptionPlan: userTable.subscriptionPlan,
        subscriptionPeriodEnd: userTable.subscriptionPeriodEnd,
      })
      .from(userTable)
      .where(eq(userTable.id, currentUser.id))
      .limit(1)

    const stripeReady = isStripeConfigured()

    const plans = BILLING_PLAN_LIST.map((plan) => ({
      ...plan,
      configured: stripeReady && Boolean(getPriceIdForPlan(plan.id)),
    }))

    return NextResponse.json({
      stripeConfigured: stripeReady,
      role: dbUser?.role || currentUser.role,
      subscription: {
        plan: dbUser?.subscriptionPlan || 'free',
        status: dbUser?.subscriptionStatus || 'free',
        periodEnd: dbUser?.subscriptionPeriodEnd ? dbUser.subscriptionPeriodEnd.toISOString() : null,
        hasStripeCustomer: Boolean(dbUser?.stripeCustomerId),
      },
      plans,
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not load billing details.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)

    if (!isStripeConfigured()) {
      return NextResponse.json(
        { error: 'Billing is not configured yet. Set STRIPE_SECRET_KEY and Stripe price IDs to enable checkout.' },
        { status: 503 }
      )
    }

    const body = await request.json().catch(() => ({}))
    const planIdRaw = String(body?.planId || '').trim()

    if (!isPlanId(planIdRaw)) {
      return NextResponse.json({ error: 'Invalid plan selected.' }, { status: 400 })
    }

    const priceId = getPriceIdForPlan(planIdRaw)
    if (!priceId) {
      const plan = BILLING_PLANS[planIdRaw]
      return NextResponse.json(
        { error: `${plan.name} is not configured yet (${plan.priceEnvKey} is missing).` },
        { status: 503 }
      )
    }

    const stripe = getStripe()

    const [dbUser] = await db
      .select({
        id: userTable.id,
        email: userTable.email,
        name: userTable.name,
        role: userTable.role,
        stripeCustomerId: userTable.stripeCustomerId,
      })
      .from(userTable)
      .where(eq(userTable.id, currentUser.id))
      .limit(1)

    let customerId = dbUser?.stripeCustomerId || null

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: dbUser?.email || currentUser.email,
        name: dbUser?.name || currentUser.name,
        metadata: {
          userId: currentUser.id,
          role: dbUser?.role || currentUser.role,
        },
      })
      customerId = customer.id

      await db
        .update(userTable)
        .set({ stripeCustomerId: customerId, updatedAt: new Date() })
        .where(eq(userTable.id, currentUser.id))

      await Promise.all([
        db.update(brands).set({ stripeCustomerId: customerId, updatedAt: new Date() }).where(eq(brands.userId, currentUser.id)),
        db.update(creators).set({ stripeCustomerId: customerId, updatedAt: new Date() }).where(eq(creators.userId, currentUser.id)),
      ])
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      request.headers.get('origin') ||
      'http://localhost:3000'

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      allow_promotion_codes: true,
      success_url: `${origin}/billing?checkout=success&plan=${planIdRaw}`,
      cancel_url: `${origin}/billing?checkout=cancelled`,
      metadata: {
        userId: currentUser.id,
        planId: planIdRaw,
      },
      subscription_data: {
        metadata: {
          userId: currentUser.id,
          planId: planIdRaw,
        },
      },
    })

    if (!checkoutSession.url) {
      return NextResponse.json({ error: 'Could not create checkout session.' }, { status: 500 })
    }

    return NextResponse.json({ url: checkoutSession.url })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not start checkout.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
