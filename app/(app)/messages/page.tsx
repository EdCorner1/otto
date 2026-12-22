'use client'

import * as React from 'react'
import Link from 'next/link'
import { MessageSquare } from 'lucide-react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  SkeletonCard,
} from '@/components/ui'

type DealThread = {
  id: string
  status: string
  jobs: { title: string } | null
  brands: { company_name: string; logo_url?: string | null } | null
  creators: { display_name: string; avatar_url?: string | null } | null
  last_message: { content: string; created_at: string } | null
  updated_at: string
}

function cleanPreview(content: string): string {
  return content.replace(/^\[SYSTEM:[^\]]+\]\s*/, '')
}

export default function MessagesPage() {
  const [role, setRole] = React.useState<'brand' | 'creator'>('creator')
  const [threads, setThreads] = React.useState<DealThread[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    let cancelled = false
    fetch('/api/deals', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        setRole(data.role === 'brand' ? 'brand' : 'creator')
        setThreads(Array.isArray(data.deals) ? data.deals : [])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inbox</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">Messages</h1>
        <p className="mt-1 text-sm text-muted">
          Direct deal conversations with brands and creators.
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard hasAvatar lines={2} />
          <SkeletonCard hasAvatar lines={2} />
          <SkeletonCard hasAvatar lines={2} />
        </div>
      ) : threads.length === 0 ? (
        <Card>
          <EmptyState
            icon={<MessageSquare className="h-6 w-6" />}
            title="No conversations yet"
            description="Once you have an active deal, your direct message thread will appear here."
            action={
              <Link href="/jobs">
                <Button>Browse briefs</Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <Card padding="none">
          <CardContent className="divide-y divide-border/70">
            {threads.map((thread) => {
              const name =
                role === 'brand'
                  ? thread.creators?.display_name || 'Creator'
                  : thread.brands?.company_name || 'Brand'
              const avatar =
                role === 'brand'
                  ? thread.creators?.avatar_url
                  : thread.brands?.logo_url
              const ts = thread.last_message?.created_at || thread.updated_at

              return (
                <Link
                  key={thread.id}
                  href={`/messages/${thread.id}`}
                  className="flex items-center gap-4 p-4 sm:p-5 transition-colors hover:bg-canvas/70"
                >
                  <Avatar src={avatar} name={name} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-display text-base font-bold text-ink">{name}</p>
                      <span className="shrink-0 text-xs text-muted">
                        {new Date(ts).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2">
                      <p className="truncate text-xs font-semibold text-muted">
                        {thread.jobs?.title || 'Direct collaboration'}
                      </p>
                      <Badge variant="outline" size="sm">
                        {thread.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    {thread.last_message ? (
                      <p className="mt-1 truncate text-sm text-muted">
                        {cleanPreview(thread.last_message.content)}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs italic text-muted">No messages yet — say hi!</p>
                    )}
                  </div>
                </Link>
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
