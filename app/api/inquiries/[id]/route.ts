import { NextRequest, NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { brands, creators, db, deals, inquiries, messages, user as userTable } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import { createNotification } from '@/lib/server/notifications'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ id: string }> }

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'Inquiry not found.' }, { status: 404 })
    }

    const currentUser = await requireUser(request.headers)

    const [creator] = await db
      .select({ id: creators.id })
      .from(creators)
      .where(eq(creators.userId, currentUser.id))
      .limit(1)

    if (!creator) {
      return NextResponse.json({ error: 'Not a creator.' }, { status: 403 })
    }

    const [inquiry] = await db
      .select()
      .from(inquiries)
      .where(and(eq(inquiries.id, id), eq(inquiries.creatorId, creator.id)))
      .limit(1)

    if (!inquiry) {
      return NextResponse.json({ error: 'Inquiry not found.' }, { status: 404 })
    }

    return NextResponse.json({
      inquiry: {
        id: inquiry.id,
        creator_id: inquiry.creatorId,
        brand_name: inquiry.brandName,
        brand_email: inquiry.brandEmail,
        brand_company: inquiry.brandCompany,
        budget: inquiry.budget,
        timeline: inquiry.timeline,
        message: inquiry.message,
        status: inquiry.status,
        deal_id: inquiry.dealId,
        created_at: inquiry.createdAt.toISOString(),
      },
    })
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 })
    }
    return NextResponse.json({ error: 'Server error.' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'Inquiry not found.' }, { status: 404 })
    }

    const currentUser = await requireUser(request.headers)

    const [creator] = await db
      .select({ id: creators.id, displayName: creators.displayName, userId: creators.userId })
      .from(creators)
      .where(eq(creators.userId, currentUser.id))
      .limit(1)

    if (!creator) {
      return NextResponse.json({ error: 'Not a creator.' }, { status: 403 })
    }

    const [inquiry] = await db
      .select()
      .from(inquiries)
      .where(and(eq(inquiries.id, id), eq(inquiries.creatorId, creator.id)))
      .limit(1)

    if (!inquiry) {
      return NextResponse.json({ error: 'Inquiry not found.' }, { status: 404 })
    }

    const body = await request.json()
    const action = String(body?.action || '')

    if (action === 'reply') {
      let dealId = inquiry.dealId

      const [brandUser] = await db
        .select({ id: userTable.id })
        .from(userTable)
        .where(eq(userTable.email, inquiry.brandEmail))
        .limit(1)

      let brandId: string | null = null
      if (brandUser) {
        const [brandRow] = await db
          .select({ id: brands.id })
          .from(brands)
          .where(eq(brands.userId, brandUser.id))
          .limit(1)
        brandId = brandRow?.id || null
      }

      if (!dealId) {
        const parsedBudget = inquiry.budget
          ? Math.round(parseFloat(inquiry.budget.replace(/[^0-9.]/g, ''))) || null
          : null

        const [newDeal] = await db
          .insert(deals)
          .values({
            brandId,
            creatorId: creator.id,
            status: 'application_sent',
            budget: parsedBudget,
          })
          .returning({ id: deals.id })

        dealId = newDeal?.id || null

        if (dealId) {
          await db
            .update(inquiries)
            .set({ dealId, updatedAt: new Date() })
            .where(eq(inquiries.id, id))
        }
      }

      if (!dealId) {
        return NextResponse.json({ error: 'Could not create deal thread.' }, { status: 500 })
      }

      const replyMessage = String(body?.message || inquiry.message || '').trim()
      if (replyMessage) {
        await db.insert(messages).values({
          dealId,
          senderId: currentUser.id,
          content: replyMessage,
        })
      }

      await db
        .update(inquiries)
        .set({ status: 'replied', updatedAt: new Date() })
        .where(eq(inquiries.id, id))

      if (brandUser?.id) {
        await createNotification({
          userId: brandUser.id,
          type: 'new_message',
          content: `${creator.displayName || 'A creator'} replied to your inquiry.`,
          linkUrl: `/messages/${dealId}`,
        })
      }

      return NextResponse.json({ ok: true, dealId })
    }

    if (action === 'decline') {
      await db
        .update(inquiries)
        .set({ status: 'declined', updatedAt: new Date() })
        .where(eq(inquiries.id, id))
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 })
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 })
    }
    return NextResponse.json({ error: 'Server error.' }, { status: 500 })
  }
}
