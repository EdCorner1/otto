'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowRight, Handshake, MessageSquare } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  SkeletonCard,
  Tabs,
} from '@/components/ui'

type DealListItem = {
  id: string
  status: string
  value: number | null
  created_at: string
  jobs: { title: string } | null
  brands: { company_name: string } | null
  creators: { display_name: string } | null
}

function statusVariant(status: string): 'default' | 'accent' | 'success' | 'warning' | 'danger' | 'outline' {
  switch (status) {
    case 'paid':
    case 'complete':
    case 'reviewed':
      return 'success'
    case 'offered':
    case 'submitted':
    case 'in_progress':
      return 'warning'
    case 'archived':
    case 'declined':
    case 'cancelled':
      return 'danger'
    default:
      return 'default'
  }
}

function isClosed(status: string): boolean {
  return ['complete', 'archived', 'cancelled', 'declined'].includes(status)
}

export default function DealsPage() {
  const [role, setRole] = React.useState<'brand' | 'creator'>('creator')
  const [deals, setDeals] = React.useState<DealListItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [tab, setTab] = React.useState<'active' | 'completed' | 'all'>('active')

  React.useEffect(() => {
    let cancelled = false
    fetch('/api/deals', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        setRole(data.role === 'brand' ? 'brand' : 'creator')
        setDeals(Array.isArray(data.deals) ? data.deals : [])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const activeDeals = deals.filter((d) => !isClosed(d.status))
  const completedDeals = deals.filter((d) => isClosed(d.status))
  const visible = tab === 'active' ? activeDeals : tab === 'completed' ? completedDeals : deals

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-label">Collaborations</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">Deals</h1>
          <p className="mt-1 text-sm text-muted">
            Track offers, deliverables, reviews, and payouts in one place.
          </p>
        </div>
        <Link href="/jobs">
          <Button variant="outline">{role === 'brand' ? 'Manage briefs' : 'Browse briefs'}</Button>
        </Link>
      </div>

      <Tabs
        value={tab}
        onChange={(v) => setTab(v as 'active' | 'completed' | 'all')}
        items={[
          { id: 'active', label: 'Active', count: activeDeals.length },
          { id: 'completed', label: 'Completed', count: completedDeals.length },
          { id: 'all', label: 'All', count: deals.length },
        ]}
      />

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Handshake className="h-6 w-6" />}
            title="No deals in this view"
            description={
              role === 'brand'
                ? 'Accept a creator application on one of your briefs to start a deal.'
                : 'Apply to open briefs to kick off your next paid collaboration.'
            }
            action={
              <Link href="/jobs">
                <Button>{role === 'brand' ? 'View briefs' : 'Browse briefs'}</Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((deal) => {
            const counterparty =
              role === 'brand'
                ? deal.creators?.display_name || 'Creator'
                : deal.brands?.company_name || 'Brand'

            return (
              <Card key={deal.id} hoverable>
                <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={statusVariant(deal.status)} size="sm">
                        {deal.status.replace(/_/g, ' ')}
                      </Badge>
                      {deal.value ? (
                        <Badge variant="accent" size="sm">
                          ${deal.value.toLocaleString()}
                        </Badge>
                      ) : null}
                    </div>
                    <h2 className="truncate font-display text-lg font-bold text-ink">
                      {deal.jobs?.title || 'Direct collaboration'}
                    </h2>
                    <p className="text-xs text-muted">
                      With {counterparty} · Started {new Date(deal.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link href={`/messages/${deal.id}`}>
                      <Button variant="outline" size="sm" leftIcon={<MessageSquare className="h-4 w-4" />}>
                        Messages
                      </Button>
                    </Link>
                    <Link href={`/deals/${deal.id}`}>
                      <Button size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
                        Open deal
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
