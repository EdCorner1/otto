import { NextRequest, NextResponse } from 'next/server'
import { desc, eq } from 'drizzle-orm'
import { creators, db, inquiries } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import { createNotification } from '@/lib/server/notifications'

export const runtime = 'nodejs'

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

// Public endpoint: brand inquiry from /[handle]
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { creatorId, brandName, brandEmail, brandCompany, budget, timeline, message } = body || {}

    if (
      !creatorId ||
      typeof creatorId !== 'string' ||
      !isUuid(creatorId) ||
      !brandEmail ||
      typeof brandEmail !== 'string' ||
      !isValidEmail(brandEmail.trim())
    ) {
      return NextResponse.json({ error: 'Missing required fields.' }, { status: 400 })
    }

    const [creator] = await db
      .select({ id: creators.id, userId: creators.userId, displayName: creators.displayName })
      .from(creators)
      .where(eq(creators.id, creatorId))
      .limit(1)

    if (!creator) {
      return NextResponse.json({ error: 'Creator not found.' }, { status: 404 })
    }

    const [inserted] = await db
      .insert(inquiries)
      .values({
        creatorId,
        brandName: String(brandName || '').trim() || null,
        brandEmail: brandEmail.trim().toLowerCase(),
        brandCompany: String(brandCompany || '').trim() || null,
        budget: String(budget || '').trim() || null,
        timeline: String(timeline || '').trim() || null,
        message: String(message || '').trim().slice(0, 1000) || null,
        status: 'pending',
      })
      .returning()

    const notifContent = `New inquiry from ${brandName || brandEmail}${brandCompany ? ` at ${brandCompany}` : ''}.`
    await createNotification({
      userId: creator.userId,
      type: 'new_inquiry',
      content: notifContent,
      linkUrl: '/notifications',
    })

    return NextResponse.json(
      {
        ok: true,
        inquiry: {
          id: inserted.id,
          creator_id: inserted.creatorId,
          brand_name: inserted.brandName,
          brand_email: inserted.brandEmail,
          brand_company: inserted.brandCompany,
          budget: inserted.budget,
          timeline: inserted.timeline,
          message: inserted.message,
          status: inserted.status,
          deal_id: inserted.dealId,
          created_at: inserted.createdAt.toISOString(),
        },
      },
      { status: 201 }
    )
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Server error.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)

    const [creator] = await db
      .select({ id: creators.id })
      .from(creators)
      .where(eq(creators.userId, currentUser.id))
      .limit(1)

    if (!creator) {
      return NextResponse.json({ error: 'Not a creator.' }, { status: 403 })
    }

    const rows = await db
      .select()
      .from(inquiries)
      .where(eq(inquiries.creatorId, creator.id))
      .orderBy(desc(inquiries.createdAt))

    return NextResponse.json({
      inquiries: rows.map((row) => ({
        id: row.id,
        creator_id: row.creatorId,
        brand_name: row.brandName,
        brand_email: row.brandEmail,
        brand_company: row.brandCompany,
        budget: row.budget,
        timeline: row.timeline,
        message: row.message,
        status: row.status,
        deal_id: row.dealId,
        created_at: row.createdAt.toISOString(),
      })),
    })
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 })
    }
    const msg = err instanceof Error ? err.message : 'Server error.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
