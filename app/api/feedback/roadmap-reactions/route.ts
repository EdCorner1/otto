import { NextResponse } from 'next/server'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { db, feedbackRoadmapReactions, hasDatabaseUrl } from '@/db'

export const runtime = 'nodejs'

type Role = 'creator' | 'brand'
type Vote = 'up' | 'down' | 'none'

function sanitizeText(value: unknown) {
  return String(value || '').trim()
}

function isValidRole(value: unknown): value is Role {
  return value === 'creator' || value === 'brand'
}

function isValidVote(value: unknown): value is Vote {
  return value === 'up' || value === 'down' || value === 'none'
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const page = sanitizeText(url.searchParams.get('page')) || 'home-roadmap'

    if (!hasDatabaseUrl()) {
      return NextResponse.json({ ok: true, counts: {}, page })
    }

    const rows = await db
      .select({
        cardId: feedbackRoadmapReactions.cardId,
        vote: feedbackRoadmapReactions.vote,
        total: sql<number>`count(*)::int`,
      })
      .from(feedbackRoadmapReactions)
      .where(
        and(
          eq(feedbackRoadmapReactions.page, page),
          inArray(feedbackRoadmapReactions.vote, ['up', 'down'])
        )
      )
      .groupBy(feedbackRoadmapReactions.cardId, feedbackRoadmapReactions.vote)

    const counts: Record<string, { up: number; down: number }> = {}

    for (const row of rows) {
      const cardId = sanitizeText(row.cardId)
      if (!cardId || (row.vote !== 'up' && row.vote !== 'down')) continue
      if (!counts[cardId]) {
        counts[cardId] = { up: 0, down: 0 }
      }
      counts[cardId][row.vote] += Number(row.total) || 0
    }

    return NextResponse.json({ ok: true, counts, page })
  } catch (error) {
    console.error('Roadmap reactions fetch error:', error)
    return NextResponse.json({ ok: true, counts: {} })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)

    const cardId = sanitizeText(body?.cardId)
    const vote = body?.vote
    const role = body?.role
    const page = sanitizeText(body?.page) || 'home-roadmap'
    const emailRaw = sanitizeText(body?.email).toLowerCase()
    const email = emailRaw || null

    if (!cardId || cardId.length > 120) {
      return NextResponse.json({ error: 'Invalid card.' }, { status: 400 })
    }

    if (!isValidVote(vote)) {
      return NextResponse.json({ error: 'Invalid reaction.' }, { status: 400 })
    }

    if (role != null && !isValidRole(role)) {
      return NextResponse.json({ error: 'Invalid role.' }, { status: 400 })
    }

    if (email && !isValidEmail(email)) {
      return NextResponse.json({ error: 'Invalid email.' }, { status: 400 })
    }

    if (!hasDatabaseUrl()) {
      return NextResponse.json({ ok: true })
    }

    await db.insert(feedbackRoadmapReactions).values({
      cardId,
      vote,
      role: isValidRole(role) ? role : null,
      email,
      page,
      userAgent: req.headers.get('user-agent') || null,
      rawPayload: body,
      submittedAt: new Date(),
    })

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Roadmap reaction save error:', error)
    return NextResponse.json({ error: 'Could not save reaction right now.' }, { status: 500 })
  }
}
