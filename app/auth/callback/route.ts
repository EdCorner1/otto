import { NextResponse, type NextRequest } from 'next/server'

function getSafePath(raw: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/auth/callback') ||
    trimmed.startsWith('/auth/v1/callback')
  ) {
    return null
  }
  return trimmed
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const next = getSafePath(searchParams.get('next') || searchParams.get('redirectTo'))
  const roleParam = searchParams.get('role')?.trim().toLowerCase()
  const role = roleParam === 'brand' || roleParam === 'creator' ? roleParam : null

  const targetPath = next ?? (role ? `/onboarding?role=${role}` : '/dashboard')

  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim() || request.nextUrl.origin
  const canonicalOrigin = configuredOrigin.includes('edcorner.co.uk')
    ? 'https://ottougc.com'
    : configuredOrigin

  return NextResponse.redirect(new URL(targetPath, canonicalOrigin))
}
