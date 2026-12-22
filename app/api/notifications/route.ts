import { NextRequest, NextResponse } from 'next/server'
import { and, desc, eq } from 'drizzle-orm'
import { db, notifications } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)

    const rows = await db
      .select({
        id: notifications.id,
        user_id: notifications.userId,
        type: notifications.type,
        content: notifications.content,
        read: notifications.read,
        created_at: notifications.createdAt,
        link_url: notifications.linkUrl,
      })
      .from(notifications)
      .where(eq(notifications.userId, currentUser.id))
      .orderBy(desc(notifications.createdAt))
      .limit(200)

    const formatted = rows.map((row) => ({
      ...row,
      created_at: row.created_at.toISOString(),
    }))

    const unreadCount = formatted.filter((item) => !item.read).length

    return NextResponse.json({ notifications: formatted, unreadCount })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not fetch notifications.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)

    const body = await request.json().catch(() => ({}))
    const markAll = Boolean(body?.all)
    const id = typeof body?.id === 'string' ? body.id.trim() : ''

    if (markAll) {
      await db
        .update(notifications)
        .set({ read: true })
        .where(and(eq(notifications.userId, currentUser.id), eq(notifications.read, false)))

      return NextResponse.json({ ok: true, all: true })
    }

    if (!id) {
      return NextResponse.json({ error: 'Missing notification id.' }, { status: 400 })
    }

    await db
      .update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, currentUser.id)))

    return NextResponse.json({ ok: true, id })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not update notification(s).'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
