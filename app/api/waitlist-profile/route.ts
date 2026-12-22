import { NextResponse } from 'next/server'
import { db, hasDatabaseUrl, waitlist, waitlistProfiles } from '@/db'

export const runtime = 'nodejs'

type Role = 'creator' | 'brand'

function isValidRole(value: unknown): value is Role {
  return value === 'creator' || value === 'brand'
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)
    const role = body?.role
    const rawEmail = String(body?.email || '').trim().toLowerCase()
    const email = rawEmail || null

    if (!isValidRole(role)) {
      return NextResponse.json({ error: 'Invalid role.' }, { status: 400 })
    }

    if (email && !isValidEmail(email)) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
    }

    if (!hasDatabaseUrl()) {
      return NextResponse.json({ error: 'Waitlist profile storage is not configured yet.' }, { status: 500 })
    }

    const answersFromBody =
      body?.answers && typeof body.answers === 'object'
        ? body.answers
        : Object.fromEntries(
            Object.entries(body || {}).filter(([key]) => !['email', 'role'].includes(key))
          )

    if (email) {
      await db
        .insert(waitlist)
        .values({ email, role })
        .onConflictDoUpdate({
          target: waitlist.email,
          set: { role },
        })
    }

    await db.insert(waitlistProfiles).values({
      email,
      role,
      answers: answersFromBody,
      rawPayload: body,
      submittedAt: new Date(),
    })

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Waitlist profile save error:', error)
    return NextResponse.json({ error: 'Could not save the waitlist profile right now.' }, { status: 500 })
  }
}
