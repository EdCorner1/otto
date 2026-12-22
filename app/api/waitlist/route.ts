import { NextResponse } from 'next/server'
import { db, hasDatabaseUrl, waitlist } from '@/db'

export const runtime = 'nodejs'

type Role = 'creator' | 'brand'

const RESEND_API_BASE = 'https://api.resend.com'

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
    const email = String(body?.email || '').trim().toLowerCase()

    if (!isValidRole(role)) {
      return NextResponse.json({ error: 'Invalid role.' }, { status: 400 })
    }

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
    }

    if (!hasDatabaseUrl()) {
      return NextResponse.json({ error: 'Waitlist database is not configured yet.' }, { status: 500 })
    }

    await db
      .insert(waitlist)
      .values({ email, role })
      .onConflictDoUpdate({
        target: waitlist.email,
        set: { role },
      })

    // Sync to direct Resend audience API if configured (graceful no-op otherwise)
    const resendApiKey = process.env.RESEND_API_KEY?.trim()
    const resendAudienceId =
      role === 'creator'
        ? process.env.RESEND_OTTO_CREATORS_AUDIENCE_ID?.trim()
        : process.env.RESEND_OTTO_BRANDS_AUDIENCE_ID?.trim()

    if (resendApiKey && resendAudienceId) {
      try {
        const resendRes = await fetch(
          `${RESEND_API_BASE}/audiences/${encodeURIComponent(resendAudienceId)}/contacts`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email,
              unsubscribed: false,
            }),
          }
        )

        if (!resendRes.ok && resendRes.status !== 409) {
          const errorBody = await resendRes.text().catch(() => '')
          console.error('Resend audience sync failed:', resendRes.status, errorBody)
        }
      } catch (error) {
        console.error('Resend audience sync error:', error)
      }
    }

    const redirectUrl = role === 'creator' ? '/creators/welcome' : '/brands/welcome'
    return NextResponse.json({ ok: true, redirectUrl })
  } catch (error) {
    console.error('Waitlist signup error:', error)
    return NextResponse.json({ error: 'Could not join the waitlist right now.' }, { status: 500 })
  }
}
