import { NextRequest, NextResponse } from 'next/server'
import { asc, eq, inArray } from 'drizzle-orm'
import { brands, creators, db, deals, jobs, messages, user as userTable } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import { createNotification } from '@/lib/server/notifications'

export const runtime = 'nodejs'

type Role = 'brand' | 'creator'
type RouteContext = { params: Promise<{ id: string }> }

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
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
        ? brandRow?.companyName || currentUser.name || currentUser.email.split('@')[0] || 'Brand'
        : creatorRow?.displayName || currentUser.name || currentUser.email.split('@')[0] || 'Creator',
  }
}

async function resolveSenderNames(senderIds: string[]): Promise<Map<string, string>> {
  const uniqueIds = Array.from(new Set(senderIds.filter(Boolean)))
  const map = new Map<string, string>()
  if (!uniqueIds.length) return map

  const [userRows, brandRows, creatorRows] = await Promise.all([
    db.select({ id: userTable.id, name: userTable.name, email: userTable.email }).from(userTable).where(inArray(userTable.id, uniqueIds)),
    db.select({ userId: brands.userId, companyName: brands.companyName }).from(brands).where(inArray(brands.userId, uniqueIds)),
    db.select({ userId: creators.userId, displayName: creators.displayName }).from(creators).where(inArray(creators.userId, uniqueIds)),
  ])

  for (const row of userRows) {
    map.set(row.id, row.name || row.email.split('@')[0] || 'User')
  }
  for (const row of brandRows) {
    if (row.companyName) map.set(row.userId, row.companyName)
  }
  for (const row of creatorRows) {
    if (row.displayName) map.set(row.userId, row.displayName)
  }

  return map
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    const auth = await resolveContext(request)

    const [deal] = await db
      .select({ id: deals.id, brandId: deals.brandId, creatorId: deals.creatorId })
      .from(deals)
      .where(eq(deals.id, id))
      .limit(1)

    if (!deal) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    if (!canAccessDeal(deal, auth.role, auth.brandId, auth.creatorId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const rows = await db
      .select({
        id: messages.id,
        sender_id: messages.senderId,
        content: messages.content,
        created_at: messages.createdAt,
      })
      .from(messages)
      .where(eq(messages.dealId, id))
      .orderBy(asc(messages.createdAt))
      .limit(300)

    const senderNames = await resolveSenderNames(rows.map((r) => r.sender_id))

    return NextResponse.json({
      currentUserId: auth.user.id,
      messages: rows.map((row) => ({
        id: row.id,
        sender_id: row.sender_id,
        content: row.content,
        created_at: row.created_at.toISOString(),
        sender_name: senderNames.get(row.sender_id) || 'User',
      })),
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not fetch messages.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    const auth = await resolveContext(request)

    const [deal] = await db
      .select({
        id: deals.id,
        brandId: deals.brandId,
        creatorId: deals.creatorId,
        jobTitle: jobs.title,
      })
      .from(deals)
      .leftJoin(jobs, eq(deals.jobId, jobs.id))
      .where(eq(deals.id, id))
      .limit(1)

    if (!deal) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    if (!canAccessDeal(deal, auth.role, auth.brandId, auth.creatorId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const content = String(body?.content || '').trim()

    if (!content) {
      return NextResponse.json({ error: 'Message content is required.' }, { status: 400 })
    }

    if (content.length > 4000) {
      return NextResponse.json({ error: 'Message is too long.' }, { status: 400 })
    }

    const [inserted] = await db
      .insert(messages)
      .values({
        dealId: id,
        senderId: auth.user.id,
        content,
      })
      .returning({
        id: messages.id,
        sender_id: messages.senderId,
        content: messages.content,
        created_at: messages.createdAt,
      })

    await db.update(deals).set({ updatedAt: new Date() }).where(eq(deals.id, id))

    let recipientUserId: string | null = null
    if (auth.role === 'brand' && deal.creatorId) {
      const [c] = await db.select({ userId: creators.userId }).from(creators).where(eq(creators.id, deal.creatorId)).limit(1)
      recipientUserId = c?.userId || null
    } else if (auth.role === 'creator' && deal.brandId) {
      const [b] = await db.select({ userId: brands.userId }).from(brands).where(eq(brands.id, deal.brandId)).limit(1)
      recipientUserId = b?.userId || null
    }

    if (recipientUserId) {
      await createNotification({
        userId: recipientUserId,
        type: 'new_message',
        content: `${auth.senderName}: ${content.slice(0, 120)}${content.length > 120 ? '…' : ''}${deal.jobTitle ? ` (${deal.jobTitle})` : ''}`,
        linkUrl: `/messages/${id}`,
      })
    }

    return NextResponse.json(
      {
        message: {
          id: inserted.id,
          sender_id: inserted.sender_id,
          content: inserted.content,
          created_at: inserted.created_at.toISOString(),
          sender_name: auth.senderName,
        },
      },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not send message.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
