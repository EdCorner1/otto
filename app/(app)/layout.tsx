'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { AppShell } from '@/components/layout/AppShell'
import { Skeleton, SkeletonCard } from '@/components/ui'
import { signOut, useSession } from '@/lib/auth-client'

const PRIVATE_PREFIXES = [
  '/dashboard',
  '/jobs',
  '/deals',
  '/messages',
  '/notifications',
  '/billing',
  '/onboarding',
  '/profile',
  '/portfolio',
]

function isPrivateRoute(pathname: string): boolean {
  return PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || ''
  const router = useRouter()
  const { data: session, isPending } = useSession()
  const [unreadCount, setUnreadCount] = React.useState(0)
  const [profileMeta, setProfileMeta] = React.useState<{
    handle?: string | null
    avatarUrl?: string | null
  }>({})

  const isPrivate = isPrivateRoute(pathname)
  const isOnboarding = pathname === '/onboarding' || pathname.startsWith('/onboarding/')
  const user = session?.user ?? null

  // Redirect unauthenticated users away from private routes
  React.useEffect(() => {
    if (!isPending && !user && isPrivate) {
      const nextParam = pathname ? `?next=${encodeURIComponent(pathname)}` : ''
      router.replace(`/login${nextParam}`)
    }
  }, [isPending, user, isPrivate, pathname, router])

  // Fetch unread notifications on mount and every 30s when authenticated
  React.useEffect(() => {
    if (!user) {
      setUnreadCount(0)
      return
    }

    let cancelled = false

    const fetchUnread = async () => {
      try {
        const res = await fetch('/api/notifications', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        if (cancelled) return
        if (typeof data?.unreadCount === 'number') {
          setUnreadCount(data.unreadCount)
        } else if (Array.isArray(data?.notifications)) {
          setUnreadCount(
            data.notifications.filter((n: { read?: boolean }) => !n.read).length
          )
        }
      } catch {
        // Ignore transient polling errors
      }
    }

    fetchUnread()
    const interval = window.setInterval(fetchUnread, 30_000)

    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [user?.id])

  // Fetch lightweight handle/avatar metadata once per session
  React.useEffect(() => {
    if (!user) {
      setProfileMeta({})
      return
    }

    let cancelled = false
    fetch('/api/dashboard', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        setProfileMeta({
          handle: data.handle ?? null,
          avatarUrl: data.avatarUrl ?? null,
        })
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [user?.id])

  const handleSignOut = async () => {
    await signOut()
    router.push('/login')
    router.refresh()
  }

  // Public routes (/[handle], /explore, /creators, /brands) render immediately when unauthenticated
  if (!isPrivate && !user) {
    return (
      <div className="min-h-screen bg-canvas text-ink">
        <header className="sticky top-0 z-30 border-b border-border/80 bg-canvas/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link href="/" className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-ink">
              <span>Otto</span>
              <span className="h-2 w-2 rounded-full bg-accent" />
            </Link>
            <div className="flex items-center gap-3">
              <Link
                href="/explore"
                className="text-sm font-medium text-muted transition-colors hover:text-ink"
              >
                Explore
              </Link>
              <Link
                href="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:bg-black/5"
              >
                Sign in
              </Link>
              <Link
                href="/signup?role=creator"
                className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-accent-hover"
              >
                Get started
              </Link>
            </div>
          </div>
        </header>
        {children}
      </div>
    )
  }

  // Loading state for private routes while session resolves
  if (isPending || (!user && isPrivate)) {
    return (
      <div className="min-h-screen bg-canvas px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-10 w-28 rounded-full" />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <SkeletonCard lines={3} />
            <SkeletonCard lines={3} />
            <SkeletonCard lines={3} />
          </div>
        </div>
      </div>
    )
  }

  // Keep onboarding uncluttered
  if (isOnboarding) {
    return <div className="min-h-screen bg-canvas text-ink">{children}</div>
  }

  return (
    <AppShell
      user={{
        name: user?.name ?? null,
        email: user?.email ?? null,
        role: (user as { role?: string } | null)?.role || 'creator',
        avatarUrl: profileMeta.avatarUrl || user?.image || null,
        handle: profileMeta.handle ?? null,
      }}
      unreadCount={unreadCount}
      onSignOut={handleSignOut}
    >
      {children}
    </AppShell>
  )
}
