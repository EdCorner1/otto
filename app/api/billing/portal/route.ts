import { NextRequest, NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db, user as userTable } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import { getStripe, isStripeConfigured } from '@/lib/stripe'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)

    if (!isStripeConfigured()) {
      return NextResponse.json(
        { error: 'Billing portal is unavailable because Stripe is not configured yet.' },
        { status: 503 }
      )
    }

    const [dbUser] = await db
      .select({ stripeCustomerId: userTable.stripeCustomerId })
      .from(userTable)
      .where(eq(userTable.id, currentUser.id))
      .limit(1)

    if (!dbUser?.stripeCustomerId) {
      return NextResponse.json(
        { error: 'No active Stripe billing profile found. Subscribe to a plan first.' },
        { status: 400 }
      )
    }

    const stripe = getStripe()
    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      request.headers.get('origin') ||
      'http://localhost:3000'

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: dbUser.stripeCustomerId,
      return_url: `${origin}/billing`,
    })

    return NextResponse.json({ url: portalSession.url })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not open billing portal.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
