'use client'

import * as React from 'react'
import Link from 'next/link'
import { Bell, CheckCheck, ExternalLink } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  SkeletonCard,
  Tabs,
} from '@/components/ui'

type NotificationItem = {
  id: string
  type: string
  content: string
  read: boolean
  created_at: string
  link_url: string | null
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  const diff = Date.now() - date.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  return date.toLocaleDateString()
}

function labelForType(type: string): string {
  switch (type) {
    case 'new_inquiry':
      return 'Inquiry'
    case 'new_application':
      return 'Application'
    case 'application_accepted':
      return 'Offer'
    case 'new_message':
      return 'Message'
    case 'payment_received':
      return 'Payment'
    case 'review_requested':
      return 'Review'
    default:
      return 'Update'
  }
}

export default function NotificationsPage() {
  const [items, setItems] = React.useState<NotificationItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [filter, setFilter] = React.useState<'all' | 'unread'>('all')
  const [markingAll, setMarkingAll] = React.useState(false)

  const loadNotifications = React.useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      setItems(Array.isArray(data?.notifications) ? data.notifications : [])
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  const markRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    }).catch(() => {})
  }

  const markAllRead = async () => {
    setMarkingAll(true)
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      })
      if (res.ok) {
        setItems((prev) => prev.map((n) => ({ ...n, read: true })))
      }
    } finally {
      setMarkingAll(false)
    }
  }

  const unreadCount = items.filter((n) => !n.read).length
  const visibleItems = filter === 'unread' ? items.filter((n) => !n.read) : items

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-label">Inbox</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-muted">
            Stay up to date with pitches, deal milestones, and messages.
          </p>
        </div>
        {unreadCount > 0 ? (
          <Button
            variant="outline"
            size="sm"
            loading={markingAll}
            leftIcon={<CheckCheck className="h-4 w-4" />}
            onClick={markAllRead}
          >
            Mark all read ({unreadCount})
          </Button>
        ) : null}
      </div>

      <Tabs
        value={filter}
        onChange={(v) => setFilter(v as 'all' | 'unread')}
        items={[
          { id: 'all', label: 'All', count: items.length },
          { id: 'unread', label: 'Unread', count: unreadCount },
        ]}
      />

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      ) : visibleItems.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            description="When brands or creators interact with your briefs and deals, you will see updates here."
          />
        </Card>
      ) : (
        <Card padding="none">
          <CardContent className="divide-y divide-border/70">
            {visibleItems.map((item) => {
              const inner = (
                <div
                  className={`flex items-start justify-between gap-4 p-4 sm:p-5 transition-colors hover:bg-canvas/70 ${
                    item.read ? 'bg-surface' : 'bg-accent-soft/35'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      {!item.read ? (
                        <span className="h-2 w-2 rounded-full bg-ink" aria-label="Unread" />
                      ) : null}
                      <Badge variant={item.read ? 'outline' : 'accent'} size="sm">
                        {labelForType(item.type)}
                      </Badge>
                      <span className="text-xs text-muted">{formatDate(item.created_at)}</span>
                    </div>
                    <p className="text-sm font-medium text-ink">{item.content}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {!item.read ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          markRead(item.id)
                        }}
                      >
                        Mark read
                      </Button>
                    ) : null}
                    {item.link_url ? (
                      <ExternalLink className="h-4 w-4 text-muted" aria-hidden="true" />
                    ) : null}
                  </div>
                </div>
              )

              return item.link_url ? (
                <Link
                  key={item.id}
                  href={item.link_url}
                  onClick={() => {
                    if (!item.read) markRead(item.id)
                  }}
                  className="block"
                >
                  {inner}
                </Link>
              ) : (
                <div key={item.id}>{inner}</div>
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
