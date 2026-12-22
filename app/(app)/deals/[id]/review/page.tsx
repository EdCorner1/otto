'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, ExternalLink, Send } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FieldError,
  Input,
  Label,
  SkeletonCard,
  Textarea,
} from '@/components/ui'

type DeliverableItem = {
  id: string
  title: string
  drive_link: string
  notes: string | null
  status: string
  submitted_at: string
}

export default function DealReviewPage() {
  const params = useParams<{ id: string }>()
  const dealId = params?.id || ''

  const [dealTitle, setDealTitle] = React.useState('Deal')
  const [dealStatus, setDealStatus] = React.useState('')
  const [deliverables, setDeliverables] = React.useState<DeliverableItem[]>([])
  const [loading, setLoading] = React.useState(true)

  const [title, setTitle] = React.useState('')
  const [driveLink, setDriveLink] = React.useState('')
  const [notes, setNotes] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)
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
        setDealTitle(d?.deal?.jobs?.title || 'Collaboration')
        setDealStatus(d?.deal?.status || '')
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const res = await fetch('/api/deliverables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deal_id: dealId,
          title: title.trim() || 'Video deliverable',
          drive_link: driveLink.trim(),
          notes: notes.trim() || null,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'Could not submit deliverable.')
      setTitle('')
      setDriveLink('')
      setNotes('')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit deliverable.')
    } finally {
      setSubmitting(false)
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

      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="section-label">Creator submission</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink">{dealTitle}</h1>
        </div>
        {dealStatus ? <Badge variant="accent">{dealStatus.replace(/_/g, ' ')}</Badge> : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Submit new deliverable</CardTitle>
          <CardDescription>Upload your link so the brand can review and approve.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="title" required>
                Title
              </Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Video #1 — Final Cut"
                required
              />
            </div>
            <div>
              <Label htmlFor="link" required>
                Deliverable URL
              </Label>
              <Input
                id="link"
                type="url"
                value={driveLink}
                onChange={(e) => setDriveLink(e.target.value)}
                placeholder="https://drive.google.com/..."
                required
              />
            </div>
            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes or timestamps..."
              />
            </div>
            {error ? <FieldError message={error} /> : null}
            <Button type="submit" loading={submitting} leftIcon={<Send className="h-4 w-4" />}>
              Submit deliverable
            </Button>
          </form>
        </CardContent>
      </Card>

      {deliverables.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Submission history</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {deliverables.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-2 rounded-xl border border-border bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">{item.title}</p>
                  {item.notes ? <p className="text-xs text-muted">{item.notes}</p> : null}
                  <a
                    href={item.drive_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-ink underline"
                  >
                    Open link <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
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
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
