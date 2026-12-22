import { getSessionCookie } from 'better-auth/cookies'
import { NextResponse, type NextRequest } from 'next/server'

function getAllowedEmails(): string[] {
  const raw = process.env.OTTO_PLATFORM_ALLOWED_EMAILS?.trim()
  if (!raw) return []

  return Array.from(
    new Set(
      raw
        .split(',')
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean)
    )
  )
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const host = request.headers.get('host') || ''
  const normalizedHost = host.split(':')[0].toLowerCase()

  if (normalizedHost === 'www.ottougc.com' || normalizedHost === 'otto.edcorner.co.uk') {
    const redirectUrl = new URL(request.url)
    redirectUrl.protocol = 'https:'
    redirectUrl.host = 'ottougc.com'
    return NextResponse.redirect(redirectUrl, 308)
  }

  const publicExactRoutes = [
    '/',
    '/login',
    '/signup',
    '/creators/welcome',
    '/brands/welcome',
  ]

  const publicPrefixes = [
    '/api/auth',
    '/api/media',
    '/api/stripe/webhook',
    '/auth/callback',
    '/auth/v1',
    '/explore',
    '/creators',
    '/brands',
    '/b/',
    '/api/waitlist',
    '/api/feedback',
    '/api/inquiries',
    '/api/creators/handle',
    '/api/brands/slug',
  ]

  const reservedPrefixes = [
    '/dashboard',
    '/messages',
    '/notifications',
    '/profile',
    '/portfolio',
    '/jobs',
    '/deals',
    '/billing',
    '/settings',
    '/explore',
    '/creators',
    '/brands',
    '/platform',
    '/login',
    '/signup',
    '/onboarding',
    '/ed',
    '/auth',
    '/api',
  ]

  const looksLikePublicHandle =
    /^\/[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(pathname) &&
    !reservedPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))

  const isPublic =
    publicExactRoutes.includes(pathname) ||
    publicPrefixes.some((prefix) => pathname.startsWith(prefix)) ||
    looksLikePublicHandle

  if (isPublic) {
    return NextResponse.next()
  }

  // Check Better Auth session cookie
  const sessionCookie = getSessionCookie(request)
  if (!sessionCookie) {
    const redirectUrl = new URL('/login', request.url)
    const redirectTarget = `${pathname}${request.nextUrl.search}` || pathname
    redirectUrl.searchParams.set('redirectTo', redirectTarget)
    return NextResponse.redirect(redirectUrl)
  }

  // Optional allowlist gate: only enforced when OTTO_PLATFORM_ALLOWED_EMAILS is explicitly set
  const allowedEmails = getAllowedEmails()
  if (allowedEmails.length > 0) {
    try {
      const sessionUrl = new URL('/api/auth/get-session', request.url)
      const sessionRes = await fetch(sessionUrl, {
        headers: {
          cookie: request.headers.get('cookie') || '',
        },
        cache: 'no-store',
      })

      if (!sessionRes.ok) {
        const redirectUrl = new URL('/login', request.url)
        const redirectTarget = `${pathname}${request.nextUrl.search}` || pathname
        redirectUrl.searchParams.set('redirectTo', redirectTarget)
        return NextResponse.redirect(redirectUrl)
      }

      const data = (await sessionRes.json().catch(() => null)) as {
        user?: { email?: string | null }
      } | null
      const email = (data?.user?.email || '').trim().toLowerCase()

      if (!email || !allowedEmails.includes(email)) {
        return NextResponse.redirect(new URL('/', request.url))
      }
    } catch {
      return NextResponse.redirect(new URL('/', request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  // Only run middleware on non-static routes
  // Next.js runs this matcher against every pathname
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff|woff2|ttf)).*)',
  ],
}
