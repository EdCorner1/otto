'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Briefcase,
  ChevronDown,
  Compass,
  CreditCard,
  ExternalLink,
  FolderKanban,
  Handshake,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  User,
  X,
} from 'lucide-react'
import { Avatar, Badge, cn } from '@/components/ui'

export interface AppShellUser {
  name?: string | null
  email?: string | null
  role: 'creator' | 'brand' | string
  avatarUrl?: string | null
  handle?: string | null
}

export interface AppShellProps {
  user: AppShellUser
  unreadCount?: number
  onSignOut?: () => void | Promise<void>
  children: React.ReactNode
  maxWidth?: 'md' | 'lg' | 'xl' | 'full'
  className?: string
}

interface NavItem {
  key: string
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  showUnread?: boolean
}

const CREATOR_NAV: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { key: 'portfolio', label: 'Portfolio', href: '/portfolio', icon: FolderKanban },
  { key: 'jobs', label: 'Jobs', href: '/jobs', icon: Briefcase },
  { key: 'deals', label: 'Deals', href: '/deals', icon: Handshake },
  { key: 'messages', label: 'Messages', href: '/messages', icon: MessageSquare, showUnread: true },
  { key: 'profile', label: 'Profile', href: '/profile', icon: User },
]

const BRAND_NAV: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { key: 'explore', label: 'Explore', href: '/explore', icon: Compass },
  { key: 'jobs', label: 'Jobs', href: '/jobs', icon: Briefcase },
  { key: 'deals', label: 'Deals', href: '/deals', icon: Handshake },
  { key: 'messages', label: 'Messages', href: '/messages', icon: MessageSquare, showUnread: true },
  { key: 'billing', label: 'Billing', href: '/billing', icon: CreditCard },
]

const maxWidthClasses: Record<NonNullable<AppShellProps['maxWidth']>, string> = {
  md: 'max-w-4xl',
  lg: 'max-w-5xl',
  xl: 'max-w-6xl',
  full: 'max-w-none',
}

function OttoBrandMark() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-xl bg-ink font-display text-base font-extrabold tracking-tight text-canvas shadow-sm"
        aria-hidden="true"
      >
        O
        <span className="absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-accent" />
      </span>
      <span className="font-display text-lg font-bold tracking-tight text-ink">
        otto
      </span>
    </span>
  )
}

function isNavActive(pathname: string, href: string): boolean {
  if (pathname === href) return true
  if (href !== '/dashboard' && pathname.startsWith(`${href}/`)) return true
  return false
}

export function AppShell({
  user,
  unreadCount = 0,
  onSignOut,
  children,
  maxWidth = 'xl',
  className,
}: AppShellProps) {
  const pathname = usePathname() || ''
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const [signingOut, setSigningOut] = React.useState(false)
  const menuRef = React.useRef<HTMLDivElement>(null)

  const isBrand = user.role === 'brand'
  const navItems = isBrand ? BRAND_NAV : CREATOR_NAV
  const mobilePrimaryNav = navItems.slice(0, 5)
  const displayName = user.name?.trim() || user.email?.split('@')[0] || 'Account'
  const roleLabel = isBrand ? 'Brand' : 'Creator'
  const formattedUnread = unreadCount > 99 ? '99+' : String(unreadCount)

  // Close menus on navigation
  React.useEffect(() => {
    setMenuOpen(false)
    setDrawerOpen(false)
  }, [pathname])

  // Close user dropdown on outside click or Escape
  React.useEffect(() => {
    if (!menuOpen && !drawerOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        setDrawerOpen(false)
      }
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [menuOpen, drawerOpen])

  const handleSignOut = async () => {
    if (!onSignOut || signingOut) return
    try {
      setSigningOut(true)
      await onSignOut()
    } finally {
      setSigningOut(false)
      setMenuOpen(false)
      setDrawerOpen(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Sticky Glass Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand */}
          <Link
            href="/dashboard"
            className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20"
            aria-label="Otto dashboard"
          >
            <OttoBrandMark />
          </Link>

          {/* Center: Desktop Role-Aware Links */}
          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-1"
          >
            {navItems.map((item) => {
              const active = isNavActive(pathname, item.href)
              const Icon = item.icon
              const hasUnread = Boolean(item.showUnread && unreadCount > 0)

              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20',
                    active
                      ? 'bg-ink text-canvas shadow-sm'
                      : 'text-muted hover:bg-surface hover:text-ink'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                  {hasUnread ? (
                    <span
                      className={cn(
                        'inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none',
                        active
                          ? 'bg-accent text-ink'
                          : 'bg-accent text-ink'
                      )}
                    >
                      {formattedUnread}
                    </span>
                  ) : null}
                </Link>
              )
            })}
          </nav>

          {/* Right: Desktop User Menu + Mobile Drawer Toggle */}
          <div className="flex items-center gap-2">
            {/* Desktop User Menu */}
            <div ref={menuRef} className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="inline-flex h-10 items-center gap-2.5 rounded-full border border-border bg-surface pl-1.5 pr-3 text-left transition-all hover:border-ink/20 hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20"
              >
                <Avatar src={user.avatarUrl} name={displayName} size="sm" />
                <span className="hidden lg:inline max-w-[130px] truncate text-sm font-semibold text-ink">
                  {displayName}
                </span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 text-muted transition-transform duration-150',
                    menuOpen && 'rotate-180'
                  )}
                  aria-hidden="true"
                />
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl border border-border bg-surface p-1.5 shadow-elevated"
                >
                  <div className="px-3 py-2.5 border-b border-border/80">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-ink">
                        {displayName}
                      </p>
                      <Badge variant="accent" size="sm">
                        {roleLabel}
                      </Badge>
                    </div>
                    {user.email ? (
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {user.email}
                      </p>
                    ) : null}
                  </div>

                  <div className="py-1">
                    {user.handle ? (
                      <Link
                        href={`/${user.handle}`}
                        role="menuitem"
                        className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-canvas"
                      >
                        <span>Public profile</span>
                        <ExternalLink className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                      </Link>
                    ) : null}

                    <Link
                      href={isBrand ? '/billing' : '/profile'}
                      role="menuitem"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-canvas"
                    >
                      {isBrand ? (
                        <>
                          <CreditCard className="h-4 w-4 text-muted" aria-hidden="true" />
                          <span>Billing & plan</span>
                        </>
                      ) : (
                        <>
                          <User className="h-4 w-4 text-muted" aria-hidden="true" />
                          <span>Profile settings</span>
                        </>
                      )}
                    </Link>
                  </div>

                  {onSignOut ? (
                    <div className="border-t border-border/80 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        disabled={signingOut}
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={drawerOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-ink transition-colors hover:bg-canvas md:hidden"
            >
              {drawerOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-ink/40 backdrop-blur-[2px]"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 flex w-full max-w-xs flex-col border-l border-border bg-surface shadow-elevated">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <OttoBrandMark />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-canvas hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-3 border-b border-border/80 bg-canvas/60 px-4 py-4">
              <Avatar src={user.avatarUrl} name={displayName} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-ink">
                    {displayName}
                  </p>
                  <Badge variant="accent" size="sm">
                    {roleLabel}
                  </Badge>
                </div>
                {user.email ? (
                  <p className="truncate text-xs text-muted">{user.email}</p>
                ) : null}
              </div>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Mobile drawer navigation">
              {navItems.map((item) => {
                const active = isNavActive(pathname, item.href)
                const Icon = item.icon
                const hasUnread = Boolean(item.showUnread && unreadCount > 0)

                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex h-11 items-center justify-between rounded-xl px-3.5 text-sm font-semibold transition-colors',
                      active
                        ? 'bg-ink text-canvas'
                        : 'text-ink hover:bg-canvas'
                    )}
                  >
                    <span className="inline-flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {hasUnread ? (
                      <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-accent px-1.5 py-0.5 text-[11px] font-bold text-ink">
                        {formattedUnread}
                      </span>
                    ) : null}
                  </Link>
                )
              })}

              {user.handle ? (
                <Link
                  href={`/${user.handle}`}
                  className="mt-2 flex h-11 items-center justify-between rounded-xl border border-border px-3.5 text-sm font-medium text-ink transition-colors hover:bg-canvas"
                >
                  <span>Public profile</span>
                  <ExternalLink className="h-4 w-4 text-muted" aria-hidden="true" />
                </Link>
              ) : null}
            </nav>

            {onSignOut ? (
              <div className="border-t border-border p-3">
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={handleSignOut}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Main Content */}
      <main
        className={cn(
          'mx-auto w-full flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-12 lg:px-8',
          maxWidthClasses[maxWidth],
          className
        )}
      >
        {children}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid grid-cols-5 h-16">
          {mobilePrimaryNav.map((item) => {
            const active = isNavActive(pathname, item.href)
            const Icon = item.icon
            const hasUnread = Boolean(item.showUnread && unreadCount > 0)

            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors',
                  active ? 'text-ink' : 'text-muted hover:text-ink'
                )}
              >
                <span
                  className={cn(
                    'relative inline-flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                    active && 'bg-accent'
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {hasUnread ? (
                    <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-ink px-1 py-0.5 text-[9px] font-bold leading-none text-accent">
                      {formattedUnread}
                    </span>
                  ) : null}
                </span>
                <span className="truncate max-w-full px-1">{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
