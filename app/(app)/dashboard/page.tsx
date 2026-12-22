'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  Bell,
  Briefcase,
  CreditCard,
  DollarSign,
  FolderKanban,
  Handshake,
  MessageSquare,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
  SkeletonCard,
} from '@/components/ui'

type ActivityItem = {
  id: string
  type: 'deal' | 'application' | 'message' | 'notification'
  title: string
  description: string
  created_at: string
  href: string
}

type DashboardData = {
  role: 'creator' | 'brand'
  welcomeName: string
  handle?: string | null
  creator?: {
    activeDeals: {
      count: number
      items: Array<{
        id: string
        title: string
        brandName: string
        status: string
        value: number | null
      }>
    }
    applications: {
      count: number
      items: Array<{
        id: string
        jobId: string
        jobTitle: string
        brandName: string
        appliedAt: string
        status: string
      }>
    }
    opportunities: {
      count: number
      items: Array<{
        id: string
        title: string
        brandName: string
        budgetRange: string | null
        timeline: string | null
      }>
    }
    earnings: { total: number; thisMonth: number; pending: number }
    activity: ActivityItem[]
  }
  brand?: {
    activeBriefs: {
      count: number
      items: Array<{
        id: string
        title: string
        status: string
        applicationCount: number
      }>
    }
    applicationsToReview: {
      count: number
      items: Array<{
        id: string
        jobId: string
        creatorId: string
        creatorName: string
        creatorAvatar: string | null
        jobTitle: string
        pitchSnippet: string
      }>
    }
    spend: { total: number; thisMonth: number }
    activity: ActivityItem[]
  }
}

function formatMoney(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return '$0'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatRelativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}

function statusBadgeVariant(status: string): 'default' | 'accent' | 'success' | 'warning' | 'danger' | 'outline' {
  switch (status) {
    case 'paid':
    case 'complete':
    case 'accepted':
    case 'approved':
    case 'open':
      return 'success'
    case 'offered':
    case 'submitted':
    case 'pending':
      return 'warning'
    case 'rejected':
    case 'declined':
    case 'cancelled':
      return 'danger'
    default:
      return 'default'
  }
}

export default function DashboardPage() {
  const [data, setData] = React.useState<DashboardData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let cancelled = false
    fetch('/api/dashboard', { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(json?.error || 'Could not load dashboard.')
        return json as DashboardData
      })
      .then((json) => {
        if (!cancelled) setData(json)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load dashboard.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-5 w-96" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <Card>
        <EmptyState
          title="Could not load your dashboard"
          description={error || 'Something went wrong while loading your workspace.'}
          action={
            <Button onClick={() => window.location.reload()}>Try again</Button>
          }
        />
      </Card>
    )
  }

  if (data.role === 'brand' && data.brand) {
    const { activeBriefs, applicationsToReview, spend, activity } = data.brand

    return (
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="section-label">Brand workspace</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
              Welcome back, {data.welcomeName}
            </h1>
            <p className="mt-1 text-sm text-muted">
              Manage your UGC briefs, review creator pitches, and track active deals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/explore">
              <Button variant="outline" leftIcon={<Users className="h-4 w-4" />}>
                Browse creators
              </Button>
            </Link>
            <Link href="/jobs/new">
              <Button leftIcon={<Plus className="h-4 w-4" />}>Post a brief</Button>
            </Link>
          </div>
        </div>

        {/* KPI Row */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Active briefs
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-ink">
                  {activeBriefs.count}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-ink">
                <Briefcase className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Pending pitches
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-ink">
                  {applicationsToReview.count}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Sparkles className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Spend this month
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-ink">
                  {formatMoney(spend.thisMonth)}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <DollarSign className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Total spend
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-ink">
                  {formatMoney(spend.total)}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-canvas text-ink">
                <CreditCard className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </div>

        {/* Main Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Active Briefs */}
          <Card>
            <CardHeader
              action={
                <Link href="/jobs" className="text-xs font-semibold text-ink hover:underline">
                  View all
                </Link>
              }
            >
              <CardTitle>Active briefs</CardTitle>
              <CardDescription>Open and filled campaigns you are running.</CardDescription>
            </CardHeader>
            <CardContent>
              {activeBriefs.items.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Briefcase className="h-5 w-5" />}
                  title="No active briefs yet"
                  description="Post your first UGC brief to start receiving creator pitches."
                  action={
                    <Link href="/jobs/new">
                      <Button size="sm">Create brief</Button>
                    </Link>
                  }
                />
              ) : (
                <div className="divide-y divide-border/70">
                  {activeBriefs.items.map((job) => (
                    <Link
                      key={job.id}
                      href={`/jobs/${job.id}/manage`}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:opacity-80 transition-opacity"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{job.title}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          {job.applicationCount} application{job.applicationCount === 1 ? '' : 's'}
                        </p>
                      </div>
                      <Badge variant={statusBadgeVariant(job.status)} size="sm">
                        {job.status}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Applications to Review */}
          <Card>
            <CardHeader
              action={
                <Link href="/deals" className="text-xs font-semibold text-ink hover:underline">
                  Deals
                </Link>
              }
            >
              <CardTitle>Pitches to review</CardTitle>
              <CardDescription>Creators waiting for your response.</CardDescription>
            </CardHeader>
            <CardContent>
              {applicationsToReview.items.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Users className="h-5 w-5" />}
                  title="All caught up"
                  description="No pending applications right now. Browse creators to invite talent directly."
                  action={
                    <Link href="/explore">
                      <Button size="sm" variant="outline">
                        Explore creators
                      </Button>
                    </Link>
                  }
                />
              ) : (
                <div className="divide-y divide-border/70">
                  {applicationsToReview.items.map((app) => (
                    <Link
                      key={app.id}
                      href={`/jobs/${app.jobId}/manage`}
                      className="flex items-start gap-3 py-3 first:pt-0 last:pb-0 hover:opacity-80 transition-opacity"
                    >
                      <Avatar src={app.creatorAvatar} name={app.creatorName} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-ink">
                            {app.creatorName}
                          </p>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" />
                        </div>
                        <p className="truncate text-xs font-medium text-muted">{app.jobTitle}</p>
                        {app.pitchSnippet ? (
                          <p className="mt-1 line-clamp-1 text-xs text-muted">{app.pitchSnippet}</p>
                        ) : null}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <Card>
          <CardHeader
            action={
              <Link href="/notifications" className="text-xs font-semibold text-ink hover:underline">
                All notifications
              </Link>
            }
          >
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Latest updates across deals, pitches, and messages.</CardDescription>
          </CardHeader>
          <CardContent>
            {activity.length === 0 ? (
              <EmptyState
                compact
                icon={<Bell className="h-5 w-5" />}
                title="No recent activity"
                description="Once you post a brief or message a creator, updates will show up here."
              />
            ) : (
              <div className="divide-y divide-border/70">
                {activity.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0 hover:opacity-80 transition-opacity"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{item.title}</p>
                      <p className="truncate text-xs text-muted">{item.description}</p>
                    </div>
                    <span className="shrink-0 text-xs text-muted">
                      {formatRelativeDate(item.created_at)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  // Creator Dashboard
  const creator = data.creator!

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-label">Creator workspace</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
            Welcome back, {data.welcomeName}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Track your active deals, discover matching briefs, and grow your earnings.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/portfolio">
            <Button variant="outline" leftIcon={<FolderKanban className="h-4 w-4" />}>
              Edit portfolio
            </Button>
          </Link>
          <Link href="/jobs">
            <Button leftIcon={<Briefcase className="h-4 w-4" />}>Browse briefs</Button>
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Active deals
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-ink">
                {creator.activeDeals.count}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-ink">
              <Handshake className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Applications sent
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-ink">
                {creator.applications.count}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-canvas text-ink">
              <Briefcase className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Pending payout
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-ink">
                {formatMoney(creator.earnings.pending)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <DollarSign className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Total earned
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-ink">
                {formatMoney(creator.earnings.total)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Sparkles className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Active Deals */}
        <Card>
          <CardHeader
            action={
              <Link href="/deals" className="text-xs font-semibold text-ink hover:underline">
                View all
              </Link>
            }
          >
            <CardTitle>Active deals</CardTitle>
            <CardDescription>Ongoing collaborations and deliverables.</CardDescription>
          </CardHeader>
          <CardContent>
            {creator.activeDeals.items.length === 0 ? (
              <EmptyState
                compact
                icon={<Handshake className="h-5 w-5" />}
                title="No active deals yet"
                description="Apply to open briefs to land your next brand collaboration."
                action={
                  <Link href="/jobs">
                    <Button size="sm">Find briefs</Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-border/70">
                {creator.activeDeals.items.map((deal) => (
                  <Link
                    key={deal.id}
                    href={`/deals/${deal.id}`}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:opacity-80 transition-opacity"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{deal.title}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {deal.brandName}
                        {deal.value ? ` · ${formatMoney(deal.value)}` : ''}
                      </p>
                    </div>
                    <Badge variant={statusBadgeVariant(deal.status)} size="sm">
                      {deal.status.replace(/_/g, ' ')}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recommended Opportunities */}
        <Card>
          <CardHeader
            action={
              <Link href="/jobs" className="text-xs font-semibold text-ink hover:underline">
                Browse all
              </Link>
            }
          >
            <CardTitle>Matched opportunities</CardTitle>
            <CardDescription>Open brand briefs matched to your niche and platforms.</CardDescription>
          </CardHeader>
          <CardContent>
            {creator.opportunities.items.length === 0 ? (
              <EmptyState
                compact
                icon={<Briefcase className="h-5 w-5" />}
                title="No open briefs right now"
                description="Check the job board for fresh brand briefs and demo opportunities."
                action={
                  <Link href="/jobs">
                    <Button size="sm" variant="outline">
                      Open job board
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-border/70">
                {creator.opportunities.items.map((job) => (
                  <Link
                    key={job.id}
                    href={`/jobs/${job.id}`}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:opacity-80 transition-opacity"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{job.title}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {job.brandName}
                        {job.timeline ? ` · ${job.timeline}` : ''}
                      </p>
                    </div>
                    {job.budgetRange ? (
                      <Badge variant="accent" size="sm">
                        {job.budgetRange}
                      </Badge>
                    ) : null}
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader
          action={
            <Link href="/messages" className="text-xs font-semibold text-ink hover:underline">
              Messages
            </Link>
          }
        >
          <CardTitle>Recent activity</CardTitle>
          <CardDescription>Latest deal updates, messages, and notifications.</CardDescription>
        </CardHeader>
        <CardContent>
          {creator.activity.length === 0 ? (
            <EmptyState
              compact
              icon={<MessageSquare className="h-5 w-5" />}
              title="No recent activity"
              description="Apply to briefs or share your public portfolio link to get started."
            />
          ) : (
            <div className="divide-y divide-border/70">
              {creator.activity.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0 hover:opacity-80 transition-opacity"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{item.title}</p>
                    <p className="truncate text-xs text-muted">{item.description}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted">
                    {formatRelativeDate(item.created_at)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
