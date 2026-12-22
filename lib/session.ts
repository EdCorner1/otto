import { headers } from 'next/headers'
import { auth, type AuthSession, type AuthUser } from './auth'
import { hasDatabaseUrl } from '@/db'
import type { UserRole } from '@/db/schema'

export class UnauthorizedError extends Error {
  readonly status = 401

  constructor(message = 'Not authenticated.') {
    super(message)
    this.name = 'UnauthorizedError'
  }
}

export type SessionUser = Omit<AuthUser, 'role'> & {
  role: UserRole
}

function normalizeRole(value: unknown): UserRole {
  return value === 'brand' ? 'brand' : 'creator'
}

export async function getSession(
  requestHeaders?: Headers
): Promise<AuthSession | null> {
  if (!hasDatabaseUrl()) return null

  try {
    const hdrs = requestHeaders ?? (await headers())
    const session = await auth.api.getSession({ headers: hdrs })
    return session ?? null
  } catch {
    return null
  }
}

export async function getCurrentUser(
  requestHeaders?: Headers
): Promise<SessionUser | null> {
  const session = await getSession(requestHeaders)
  if (!session?.user) return null

  return {
    ...session.user,
    role: normalizeRole(session.user.role),
  }
}

export async function requireUser(
  requestHeaders?: Headers
): Promise<SessionUser> {
  const user = await getCurrentUser(requestHeaders)
  if (!user) {
    throw new UnauthorizedError()
  }
  return user
}
