'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, Check, ExternalLink, RotateCcw } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  FieldError,
  SkeletonCard,
} from '@/components/ui'

type DeliverableItem = {
  id: string
  title: string
  drive_link: string
  notes: string | null
  status: 'submitted' | 'approved' | 'revision_requested'
  submitted_at: string
}

export default function BrandReviewPage() {
  const params = useParams<{ id: string }>()
  const dealId = params?.id || ''

  const [dealTitle, setDealTitle] = React.useState('Deliverable review')
  const [deliverables, setDeliverables] = React.useState<DeliverableItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    if (!dealId) return
    try {
      const [dealRes, delivRes] = await Promise.all([
        fetch(`/api/deals/${encodeURIComponent(dealId)}`, { cache: 'no-store' }),
        fetch(`/api/deliverables?deal_id=${encodeURIComponent(dealId)}`, { cache: 'no-store' }),
      ])
      if (dealRes.ok) {
        const d = await dealRes.json()
        setDealTitle(d?.deal?.jobs?.title || 'Deliverable review')
      }
      if (delivRes.ok) {
        const dl = await delivRes.json()
        setDeliverables(Array.isArray(dl?.deliverables) ? dl.deliverables : [])
      }
    } finally {
      setLoading(false)
    }
  }, [dealId])

  React.useEffect(() => {
    load()
  }, [load])

  const reviewItem = async (
    deliverableId: string,
    status: 'approved' | 'revision_requested'
  ) => {
    setBusyId(deliverableId)
    setError(null)
    try {
      const res = await fetch('/api/deliverables', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deal_id: dealId,
          deliverable_id: deliverableId,
          status,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'Could not update deliverable.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update deliverable.')
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <SkeletonCard lines={5} />

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href={`/deals/${dealId}`}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to deal
      </Link>

      <div>
        <p className="section-label">Brand review</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-ink">{dealTitle}</h1>
        <p className="mt-1 text-sm text-muted">
          Approve submitted videos or request revisions directly.
        </p>
      </div>

      {error ? <FieldError message={error} /> : null}

      {deliverables.length === 0 ? (
        <Card>
          <EmptyState
            title="No deliverables submitted yet"
            description="Once the creator uploads their deliverable links, they will appear here for review."
            action={
              <Link href={`/deals/${dealId}`}>
                <Button variant="outline">Back to deal</Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {deliverables.map((item) => (
            <Card key={item.id}>
              <CardContent className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-lg font-bold text-ink">{item.title}</h2>
                      <Badge
                        variant={
                          item.status === 'approved'
                            ? 'success'
                            : item.status === 'revision_requested'
                              ? 'danger'
                              : 'warning'
                        }
                        size="sm"
                      >
                        {item.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    {item.notes ? <p className="text-sm text-muted">{item.notes}</p> : null}
                    <a
                      href={item.drive_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline underline-offset-4"
                    >
                      Open deliverable link
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      loading={busyId === item.id}
                      leftIcon={<RotateCcw className="h-4 w-4" />}
                      onClick={() => reviewItem(item.id, 'revision_requested')}
                    >
                      Request revision
                    </Button>
                    <Button
                      size="sm"
                      loading={busyId === item.id}
                      leftIcon={<Check className="h-4 w-4" />}
                      onClick={() => reviewItem(item.id, 'approved')}
                    >
                      Approve
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
