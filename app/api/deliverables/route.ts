import { NextRequest, NextResponse } from 'next/server'
import { and, desc, eq } from 'drizzle-orm'
import { brands, creators, db, deals, deliverables } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import { createNotification } from '@/lib/server/notifications'

export const runtime = 'nodejs'

type Role = 'brand' | 'creator'
type DeliverableStatus = 'submitted' | 'approved' | 'revision_requested'

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

function isDeliverableStatus(value: string): value is DeliverableStatus {
  return value === 'submitted' || value === 'approved' || value === 'revision_requested'
}

function canAccessDeal(
  deal: { brandId: string | null; creatorId: string | null },
  role: Role,
  brandId: string | null,
  creatorId: string | null
) {
  if (role === 'brand') return Boolean(brandId && deal.brandId === brandId)
  return Boolean(creatorId && deal.creatorId === creatorId)
}

async function resolveContext(request: NextRequest) {
  const currentUser = await requireUser(request.headers)
  const [[brandRow], [creatorRow]] = await Promise.all([
    db.select({ id: brands.id, companyName: brands.companyName }).from(brands).where(eq(brands.userId, currentUser.id)).limit(1),
    db.select({ id: creators.id, displayName: creators.displayName }).from(creators).where(eq(creators.userId, currentUser.id)).limit(1),
  ])

  const role: Role = currentUser.role === 'brand' || (brandRow && !creatorRow) ? 'brand' : 'creator'

  return {
    user: currentUser,
    role,
    brandId: brandRow?.id || null,
    creatorId: creatorRow?.id || null,
    senderName:
      role === 'brand'
        ? brandRow?.companyName || currentUser.name || 'Brand'
        : creatorRow?.displayName || currentUser.name || 'Creator',
  }
}

export async function GET(request: NextRequest) {
  try {
    const auth = await resolveContext(request)

    const dealId = request.nextUrl.searchParams.get('deal_id')?.trim() || ''
    if (!dealId || !isUuid(dealId)) {
      return NextResponse.json({ error: 'Valid deal_id is required.' }, { status: 400 })
    }

    const [deal] = await db
      .select({ id: deals.id, brandId: deals.brandId, creatorId: deals.creatorId, status: deals.status })
      .from(deals)
      .where(eq(deals.id, dealId))
      .limit(1)

    if (!deal) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    if (!canAccessDeal(deal, auth.role, auth.brandId, auth.creatorId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const rows = await db
      .select()
      .from(deliverables)
      .where(eq(deliverables.dealId, dealId))
      .orderBy(desc(deliverables.createdAt))

    return NextResponse.json({
      deal_id: dealId,
      deliverables: rows.map((row) => ({
        id: row.id,
        deal_id: row.dealId,
        creator_id: row.creatorId,
        title: row.title,
        drive_link: row.driveLink,
        notes: row.notes,
        status: row.status,
        submitted_at: row.createdAt.toISOString(),
        created_at: row.createdAt.toISOString(),
      })),
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not fetch deliverables.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await resolveContext(request)

    if (auth.role !== 'creator' || !auth.creatorId) {
      return NextResponse.json({ error: 'Only creators can submit deliverables.' }, { status: 403 })
    }

    const body = await request.json()
    const dealId = String(body?.deal_id || '').trim()
    const driveLink = String(body?.drive_link || '').trim()
    const title = String(body?.title || '').trim() || 'Video deliverable'
    const notes = String(body?.notes || '').trim() || null

    if (!dealId || !isUuid(dealId) || !driveLink) {
      return NextResponse.json({ error: 'deal_id and drive_link are required.' }, { status: 400 })
    }

    try {
      new URL(driveLink)
    } catch {
      return NextResponse.json({ error: 'drive_link must be a valid URL.' }, { status: 400 })
    }

    const [deal] = await db
      .select({ id: deals.id, brandId: deals.brandId, creatorId: deals.creatorId, status: deals.status })
      .from(deals)
      .where(eq(deals.id, dealId))
      .limit(1)

    if (!deal) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    if (!canAccessDeal(deal, auth.role, auth.brandId, auth.creatorId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const [inserted] = await db
      .insert(deliverables)
      .values({
        dealId,
        creatorId: auth.creatorId,
        title,
        driveLink,
        notes,
        status: 'submitted',
      })
      .returning()

    await db
      .update(deals)
      .set({
        status: 'submitted',
        submittedUrl: driveLink,
        submittedNotes: notes,
        updatedAt: new Date(),
      })
      .where(eq(deals.id, dealId))

    if (deal.brandId) {
      const [brandRow] = await db.select({ userId: brands.userId }).from(brands).where(eq(brands.id, deal.brandId)).limit(1)
      if (brandRow?.userId) {
        await createNotification({
          userId: brandRow.userId,
          type: 'review_requested',
          content: `${auth.senderName} submitted a new deliverable: ${title}.`,
          linkUrl: `/deals/${dealId}/brand-review`,
        })
      }
    }

    return NextResponse.json(
      {
        deliverable: {
          id: inserted.id,
          deal_id: inserted.dealId,
          creator_id: inserted.creatorId,
          title: inserted.title,
          drive_link: inserted.driveLink,
          notes: inserted.notes,
          status: inserted.status,
          submitted_at: inserted.createdAt.toISOString(),
          created_at: inserted.createdAt.toISOString(),
        },
      },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not save deliverable.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await resolveContext(request)

    if (auth.role !== 'brand' || !auth.brandId) {
      return NextResponse.json({ error: 'Only brands can review deliverables.' }, { status: 403 })
    }

    const body = await request.json()
    const dealId = String(body?.deal_id || '').trim()
    const deliverableId = String(body?.deliverable_id || '').trim()
    const nextStatus = String(body?.status || '').trim()

    if (
      !dealId ||
      !isUuid(dealId) ||
      !deliverableId ||
      !isUuid(deliverableId) ||
      !isDeliverableStatus(nextStatus) ||
      nextStatus === 'submitted'
    ) {
      return NextResponse.json(
        { error: 'deal_id, deliverable_id, and a valid review status are required.' },
        { status: 400 }
      )
    }

    const [deal] = await db
      .select({ id: deals.id, brandId: deals.brandId, creatorId: deals.creatorId, status: deals.status })
      .from(deals)
      .where(eq(deals.id, dealId))
      .limit(1)

    if (!deal) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    if (!canAccessDeal(deal, auth.role, auth.brandId, auth.creatorId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const [updated] = await db
      .update(deliverables)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(and(eq(deliverables.id, deliverableId), eq(deliverables.dealId, dealId)))
      .returning()

    if (!updated) {
      return NextResponse.json({ error: 'Deliverable not found.' }, { status: 404 })
    }

    const allDeliverables = await db.select().from(deliverables).where(eq(deliverables.dealId, dealId))
    const allApproved = allDeliverables.length > 0 && allDeliverables.every((d) => d.status === 'approved')

    let nextDealStatus = deal.status
    if (nextStatus === 'revision_requested') {
      nextDealStatus = 'in_progress'
      await db.update(deals).set({ status: 'in_progress', updatedAt: new Date() }).where(eq(deals.id, dealId))
    } else if (allApproved) {
      nextDealStatus = 'reviewed'
      await db.update(deals).set({ status: 'reviewed', updatedAt: new Date() }).where(eq(deals.id, dealId))
    }

    if (deal.creatorId) {
      const [creatorRow] = await db.select({ userId: creators.userId }).from(creators).where(eq(creators.id, deal.creatorId)).limit(1)
      if (creatorRow?.userId) {
        await createNotification({
          userId: creatorRow.userId,
          type: 'deal_update',
          content:
            nextStatus === 'approved'
              ? `${auth.senderName} approved deliverable "${updated.title}".`
              : `${auth.senderName} requested a revision for "${updated.title}".`,
          linkUrl: `/deals/${dealId}`,
        })
      }
    }

    return NextResponse.json({
      deliverable: {
        id: updated.id,
        deal_id: updated.dealId,
        creator_id: updated.creatorId,
        title: updated.title,
        drive_link: updated.driveLink,
        notes: updated.notes,
        status: updated.status,
        submitted_at: updated.createdAt.toISOString(),
        created_at: updated.createdAt.toISOString(),
      },
      deal_status: nextDealStatus,
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not review deliverable.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
