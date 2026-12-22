import { NextResponse } from 'next/server'
import { db, feedbackIdeas, hasDatabaseUrl } from '@/db'

export const runtime = 'nodejs'

type Role = 'creator' | 'brand'

function isValidRole(value: unknown): value is Role {
  return value === 'creator' || value === 'brand'
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function sanitizeText(value: unknown) {
  return String(value || '').trim()
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)

    const idea = sanitizeText(body?.idea)
    const role = body?.role
    const page = sanitizeText(body?.page) || 'unknown'
    const emailRaw = sanitizeText(body?.email).toLowerCase()
    const email = emailRaw || null

    if (!idea || idea.length < 6) {
      return NextResponse.json({ error: 'Please add a little more detail.' }, { status: 400 })
    }

    if (idea.length > 1000) {
      return NextResponse.json({ error: 'Please keep ideas under 1000 characters.' }, { status: 400 })
    }

    if (role != null && !isValidRole(role)) {
      return NextResponse.json({ error: 'Invalid role.' }, { status: 400 })
    }

    if (email && !isValidEmail(email)) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
    }

    if (!hasDatabaseUrl()) {
      return NextResponse.json({ error: 'Feedback storage is not configured yet.' }, { status: 500 })
    }

    await db.insert(feedbackIdeas).values({
      idea,
      role: isValidRole(role) ? role : null,
      email,
      page,
      userAgent: req.headers.get('user-agent') || null,
      rawPayload: body,
      submittedAt: new Date(),
    })

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Feedback idea save error:', error)
    return NextResponse.json({ error: 'Could not save your idea right now.' }, { status: 500 })
  }
}
